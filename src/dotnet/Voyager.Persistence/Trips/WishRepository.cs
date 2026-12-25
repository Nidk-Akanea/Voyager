using Microsoft.EntityFrameworkCore;

using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The wishes, kept in PostgreSQL. Each change is a transaction that locks the trip first: the changes of the wishes of
/// one trip wait for each other, and each one sees what the previous one wrote.
/// </summary>
/// <param name="database">The database of the request.</param>
/// <remarks>
/// The places of a list only give its order: they are all different, but may have gaps, which a deletion or a move leaves.
/// </remarks>
public sealed class WishRepository(VoyagerDbContext database) : IWishRepository
{
    #region Public Methods

    /// <inheritdoc />
    public Task<bool> AttachAsync(WishId wish, WishId destination, CancellationToken cancellationToken) =>
        ChangeAsync(
            wish,
            async found =>
            {
                var target = await FindAsync(destination, cancellationToken);
                if (target is null || target.TripId != found.TripId || !target.CanHoldWishes || !found.CanBeAttached)
                {
                    return false;
                }

                if (found.DestinationId != destination)
                {
                    await PutLastAsync(found, destination, cancellationToken);
                }

                return true;
            },
            cancellationToken);

    /// <inheritdoc />
    public Task DeleteAsync(WishId id, CancellationToken cancellationToken) =>
        ChangeAsync(
            id,
            async found =>
            {
                await DetachAllFromAsync(found, cancellationToken);
                await database.Wishes.Where(row => row.Id == id.Value).ExecuteDeleteAsync(cancellationToken);
                return true;
            },
            cancellationToken);

    /// <inheritdoc />
    public Task<bool> DetachAsync(WishId wish, CancellationToken cancellationToken) =>
        ChangeAsync(
            wish,
            async found =>
            {
                if (found.DestinationId is not null)
                {
                    await PutLastAsync(found, destination: null, cancellationToken);
                }

                return true;
            },
            cancellationToken);

    /// <inheritdoc />
    public async Task<Wish?> FindAsync(WishId id, CancellationToken cancellationToken) =>
        await database.Wishes.AsNoTracking().SingleOrDefaultAsync(row => row.Id == id.Value, cancellationToken) is { } row
            ? TripsMapping.ToWish(row)
            : null;

    /// <inheritdoc />
    public async Task<IReadOnlyList<Wish>> ListByTripAsync(TripId trip, CancellationToken cancellationToken)
    {
        var rows = await database.Wishes.AsNoTracking()
            .Where(row => row.TripId == trip.Value)
            .OrderBy(row => row.Position)
            .ThenBy(row => row.Id)
            .ToListAsync(cancellationToken);
        return [.. rows.Select(TripsMapping.ToWish)];
    }

    /// <inheritdoc />
    public Task<bool> MoveAsync(WishId wish, int position, CancellationToken cancellationToken) =>
        ChangeAsync(
            wish,
            async found =>
            {
                var others = ListOf(found.TripId, found.DestinationId).Where(row => row.Id != wish.Value);

                // The wish now at that place, which comes after the moved one, like all those that follow it.
                var next = await others.OrderBy(row => row.Position)
                    .Skip(position)
                    .Select(row => (int?)row.Position)
                    .FirstOrDefaultAsync(cancellationToken);
                if (next is { } taken)
                {
                    await others.Where(row => row.Position >= taken)
                        .ExecuteUpdateAsync(changes => changes.SetProperty(row => row.Position, row => row.Position + 1), cancellationToken);
                    await database.Wishes.Where(row => row.Id == wish.Value)
                        .ExecuteUpdateAsync(changes => changes.SetProperty(row => row.Position, taken), cancellationToken);
                }
                else
                {
                    await PutLastAsync(found, found.DestinationId, cancellationToken);
                }

                return true;
            },
            cancellationToken);

    /// <inheritdoc />
    public async Task<bool> TryAddAsync(Wish wish, CancellationToken cancellationToken)
    {
        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        if (!await LockTripAsync(wish.TripId, cancellationToken))
        {
            return false;
        }

        // The database settles a used identifier, in this trip or another one, without an error to interpret afterwards.
        var position = await NextPositionAsync(wish.TripId, destination: null, cancellationToken);
        var added = await database.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO wishes (id, trip_id, author_id, created_at, text, note, kind, position)
            VALUES ({wish.Id.Value}, {wish.TripId.Value}, {wish.AuthorId.Value}, {wish.CreatedAt.ToDateTimeOffset()}, {wish.Text}, {wish.Note}, {(int)wish.Kind}, {position})
            ON CONFLICT (id) DO NOTHING
            """,
            cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return added == 1;
    }

    /// <inheritdoc />
    public Task UpdateAsync(WishId id, WishDetails details, CancellationToken cancellationToken) =>
        ChangeAsync(
            id,
            async found =>
            {
                await database.Wishes.Where(row => row.Id == id.Value).ExecuteUpdateAsync(
                    changes => changes
                        .SetProperty(row => row.Text, details.Text)
                        .SetProperty(row => row.Note, details.Note)
                        .SetProperty(row => row.Kind, details.Kind),
                    cancellationToken);

                var changed = Wish.Restore(
                    found.Id, found.TripId, found.AuthorId, found.CreatedAt, details, found.DestinationId, found.Standing);
                if (changed.DestinationId is not null && !changed.CanBeAttached)
                {
                    await PutLastAsync(changed, destination: null, cancellationToken);
                }

                if (!changed.CanHoldWishes)
                {
                    await DetachAllFromAsync(changed, cancellationToken);
                }

                return true;
            },
            cancellationToken);

    #endregion Public Methods

    #region Private Methods

    // Runs a change of a wish alone on its trip. The wish given to the change was read under the lock: it is as the
    // previous change left it. False, with nothing written, when the change refuses or when the wish is gone. A wish deleted
    // meanwhile, whose identifier is used again in another trip, is gone too: the other one is in a trip that is not locked.
    private async Task<bool> ChangeAsync(WishId id, Func<Wish, Task<bool>> change, CancellationToken cancellationToken)
    {
        // Read before the lock, only to know what to lock.
        if (await FindAsync(id, cancellationToken) is not { } before)
        {
            return false;
        }

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        if (!await LockTripAsync(before.TripId, cancellationToken)
            || await FindAsync(id, cancellationToken) is not { } found
            || found.TripId != before.TripId
            || !await change(found))
        {
            return false;
        }

        await transaction.CommitAsync(cancellationToken);
        return true;
    }

    // Those attached to a wish go after the main list, in their order: their places are shifted past its end.
    private async Task DetachAllFromAsync(Wish destination, CancellationToken cancellationToken)
    {
        var next = await NextPositionAsync(destination.TripId, destination: null, cancellationToken);
        await ListOf(destination.TripId, destination.Id).ExecuteUpdateAsync(
            changes => changes
                .SetProperty(row => row.DestinationId, (Guid?)null)
                .SetProperty(row => row.Position, row => next + row.Position),
            cancellationToken);
    }

    private IQueryable<WishRow> ListOf(TripId trip, WishId? destination)
    {
        var destinationId = destination?.Value;
        return database.Wishes.Where(row => row.TripId == trip.Value && row.DestinationId == destinationId);
    }

    // Until the end of the transaction. NO KEY UPDATE rather than UPDATE: it stops the other changes of the wishes and the
    // deletion of the trip, but not the additions of travelers, whose foreign key only needs the trip to stay.
    private async Task<bool> LockTripAsync(TripId trip, CancellationToken cancellationToken)
    {
        var locked = await database.Trips
            .FromSql($"SELECT * FROM trips WHERE id = {trip.Value} FOR NO KEY UPDATE")
            .AsNoTracking()
            .ToListAsync(cancellationToken);
        return locked.Count > 0;
    }

    private async Task<int> NextPositionAsync(TripId trip, WishId? destination, CancellationToken cancellationToken) =>
        await ListOf(trip, destination).MaxAsync(row => (int?)row.Position, cancellationToken) is { } last ? last + 1 : 0;

    private async Task PutLastAsync(Wish wish, WishId? destination, CancellationToken cancellationToken)
    {
        var destinationId = destination?.Value;
        var next = await NextPositionAsync(wish.TripId, destination, cancellationToken);
        await database.Wishes.Where(row => row.Id == wish.Id.Value).ExecuteUpdateAsync(
            changes => changes
                .SetProperty(row => row.DestinationId, destinationId)
                .SetProperty(row => row.Position, next),
            cancellationToken);
    }

    #endregion Private Methods
}
