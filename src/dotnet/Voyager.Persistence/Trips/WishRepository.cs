using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Query;

using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The wishes, kept in PostgreSQL. The changes of the wishes of one trip wait for each other, and each one sees what the
/// previous one wrote (<see cref="WishTable"/>).
/// </summary>
/// <param name="database">The database of the request.</param>
/// <remarks>
/// The places of a list only give its order: they are all different, but may have gaps, which a deletion or a move leaves.
/// </remarks>
public sealed class WishRepository(VoyagerDbContext database) : IWishRepository
{
    #region Fields

    private readonly WishTable _table = new(database);

    #endregion Fields

    #region Public Methods

    /// <inheritdoc />
    public Task<bool> AttachAsync(WishId wish, WishId destination, CancellationToken cancellationToken) =>
        _table.ChangeAsync(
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
    public Task<Result<Unit>> ChangePositionAsync(WishId wish, GeoPoint? position, CancellationToken cancellationToken) =>
        ChangeExtrasAsync(
            wish,
            found => position is null || found.CanHavePosition ? null : TripsErrors.CannotHavePosition,
            changes => SetPosition(changes, position),
            cancellationToken);

    /// <inheritdoc />
    public Task<Result<Unit>> ChangeTimingAsync(WishId wish, WishTiming timing, CancellationToken cancellationToken) =>
        ChangeExtrasAsync(
            wish,
            found => timing == WishTiming.None || found.CanHaveTiming ? null : TripsErrors.CannotHaveTiming,
            changes => SetTiming(changes, timing),
            cancellationToken);

    /// <inheritdoc />
    public Task DeleteAsync(WishId id, CancellationToken cancellationToken) =>
        _table.ChangeAsync(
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
        _table.ChangeAsync(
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
    public Task<Wish?> FindAsync(WishId id, CancellationToken cancellationToken) => _table.FindAsync(id, cancellationToken);

    /// <inheritdoc />
    public Task<IReadOnlyList<Wish>> ListByTripAsync(TripId trip, CancellationToken cancellationToken) =>
        _table.ListByTripAsync(trip, cancellationToken);

    /// <inheritdoc />
    public Task<bool> MoveAsync(WishId wish, int position, CancellationToken cancellationToken) =>
        _table.ChangeAsync(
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
        if (!await _table.LockTripAsync(wish.TripId, cancellationToken))
        {
            return false;
        }

        // The database settles a used identifier, in this trip or another one, without an error to interpret afterwards.
        var position = await NextPositionAsync(wish.TripId, destination: null, cancellationToken);
        var added = await database.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO wishes (id, trip_id, author_id, created_at, text, note, kind, status, position)
            VALUES ({wish.Id.Value}, {wish.TripId.Value}, {wish.AuthorId.Value}, {wish.CreatedAt.ToDateTimeOffset()}, {wish.Text}, {wish.Note}, {(int)wish.Kind}, {(int)wish.Standing.Status}, {position})
            ON CONFLICT (id) DO NOTHING
            """,
            cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return added == 1;
    }

    /// <inheritdoc />
    public Task UpdateAsync(WishId id, WishDetails details, CancellationToken cancellationToken) =>
        _table.ChangeAsync(
            id,
            async found =>
            {
                var changed = found.WithDetails(details);
                await database.Wishes.Where(row => row.Id == id.Value).ExecuteUpdateAsync(
                    changes =>
                    {
                        changes
                            .SetProperty(row => row.Text, details.Text)
                            .SetProperty(row => row.Note, details.Note)
                            .SetProperty(row => row.Kind, details.Kind);
                        SetPosition(changes, changed.Position);
                        SetTiming(changes, changed.Timing);
                    },
                    cancellationToken);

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

    private static void SetPosition(UpdateSettersBuilder<WishRow> changes, GeoPoint? position)
    {
        var latitude = position?.Latitude;
        var longitude = position?.Longitude;
        changes
            .SetProperty(row => row.Latitude, latitude)
            .SetProperty(row => row.Longitude, longitude);
    }

    private static void SetTiming(UpdateSettersBuilder<WishRow> changes, WishTiming timing)
    {
        var (year, season, month) = (timing.Period?.Year, timing.Period?.Season, timing.Period?.Month);
        var (kind, days) = (timing.Duration?.Kind, timing.Duration?.Days);
        changes
            .SetProperty(row => row.PeriodYear, year)
            .SetProperty(row => row.PeriodSeason, season)
            .SetProperty(row => row.PeriodMonth, month)
            .SetProperty(row => row.DurationKind, kind)
            .SetProperty(row => row.DurationDays, days);
    }

    // Changes what the group added to a wish, unless its present type refuses it.
    private async Task<Result<Unit>> ChangeExtrasAsync(
        WishId wish,
        Func<Wish, Error?> refuse,
        Action<UpdateSettersBuilder<WishRow>> set,
        CancellationToken cancellationToken)
    {
        // Stays so when the wish is gone: the change below then never runs.
        var outcome = Result.Failure<Unit>(TripsErrors.WishNotFound);
        await _table.ChangeAsync(
            wish,
            async found =>
            {
                if (refuse(found) is { } error)
                {
                    outcome = Result.Failure<Unit>(error);
                    return false;
                }

                await database.Wishes.Where(row => row.Id == wish.Value).ExecuteUpdateAsync(set, cancellationToken);
                outcome = Result.Success();
                return true;
            },
            cancellationToken);
        return outcome;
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
