using Microsoft.EntityFrameworkCore;

using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// What the two repositories of the wishes share: reading them with their standing, and changing them one change after
/// the other. Each change is a transaction that locks the trip first: the changes of the wishes of one trip wait for each
/// other, whichever repository makes them, and each one sees what the previous one wrote.
/// </summary>
/// <param name="database">The database of the request.</param>
internal sealed class WishTable(VoyagerDbContext database)
{
    #region Public Methods

    /// <summary>
    /// Runs a change of a wish alone on its trip. The wish given to the change was read under the lock: it is as the
    /// previous change left it.
    /// </summary>
    /// <param name="id">The wish.</param>
    /// <param name="change">The change; false when it refuses.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// True once the change is written; false, with nothing written, when it refuses or when the wish is gone. A wish
    /// deleted meanwhile, whose identifier is used again in another trip, is gone too: the other one is in a trip that is
    /// not locked.
    /// </returns>
    public async Task<bool> ChangeAsync(WishId id, Func<Wish, Task<bool>> change, CancellationToken cancellationToken)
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

    /// <summary>Finds a wish, with its standing.</summary>
    /// <param name="id">The wish.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>The wish, or null when there is none.</returns>
    public async Task<Wish?> FindAsync(WishId id, CancellationToken cancellationToken) =>
        await Read().SingleOrDefaultAsync(row => row.Id == id.Value, cancellationToken) is { } row
            ? TripsMapping.ToWish(row)
            : null;

    /// <summary>Lists the wishes of a trip, with their standing.</summary>
    /// <param name="trip">The trip.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>The wishes, each list in its order.</returns>
    public async Task<IReadOnlyList<Wish>> ListByTripAsync(TripId trip, CancellationToken cancellationToken)
    {
        var rows = await Read()
            .Where(row => row.TripId == trip.Value)
            .OrderBy(row => row.Position)
            .ThenBy(row => row.Id)
            .ToListAsync(cancellationToken);
        return [.. rows.Select(TripsMapping.ToWish)];
    }

    /// <summary>
    /// Locks a trip until the end of the transaction. NO KEY UPDATE rather than UPDATE: it stops the other changes of the
    /// wishes and the deletion of the trip, but not the additions of travelers, whose foreign key only needs the trip to
    /// stay.
    /// </summary>
    /// <param name="trip">The trip.</param>
    /// <param name="cancellationToken">Stops the wait.</param>
    /// <returns>True once the trip is locked; false when it is gone.</returns>
    public async Task<bool> LockTripAsync(TripId trip, CancellationToken cancellationToken)
    {
        var locked = await database.Trips
            .FromSql($"SELECT * FROM trips WHERE id = {trip.Value} FOR NO KEY UPDATE")
            .AsNoTracking()
            .ToListAsync(cancellationToken);
        return locked.Count > 0;
    }

    #endregion Public Methods

    #region Private Methods

    // The wishes and their opinions in a single query: two would let a change of another member slip in between.
    private IQueryable<WishRow> Read() => database.Wishes.AsNoTracking().AsSingleQuery().Include(row => row.Opinions);

    #endregion Private Methods
}
