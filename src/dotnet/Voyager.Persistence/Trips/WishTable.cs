using System.Data;

using Microsoft.EntityFrameworkCore;

using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// What the repositories of the wishes share: reading them with their links, their images, their attached files
/// and their standing, and changing them one change after the other. Each change is a transaction that locks the trip
/// first: the changes of the wishes of one trip wait for each other, whichever repository makes them, and each one sees
/// what the previous one wrote.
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

    /// <summary>
    /// Runs a change of a wish alone on its trip, like the other <c>ChangeAsync</c>, and says why it is refused.
    /// </summary>
    /// <param name="id">The wish.</param>
    /// <param name="change">The change, or why it is refused.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once the change is written; else, with nothing written, its refusal, or
    /// <see cref="TripsErrors.WishNotFound"/> when the wish is gone.
    /// </returns>
    public async Task<Result<Unit>> ChangeAsync(
        WishId id,
        Func<Wish, Task<Result<Unit>>> change,
        CancellationToken cancellationToken)
    {
        // Stays so when the wish is gone: the change below then never runs.
        var outcome = Result.Failure<Unit>(TripsErrors.WishNotFound);
        await ChangeAsync(
            id,
            async found =>
            {
                outcome = await change(found);
                return outcome.IsSuccess;
            },
            cancellationToken);
        return outcome;
    }

    /// <summary>Finds a wish, with its links, its images, its attached files and its standing.</summary>
    /// <param name="id">The wish.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>The wish, or null when there is none.</returns>
    public async Task<Wish?> FindAsync(WishId id, CancellationToken cancellationToken)
    {
        var rows = await ReadAsync(wishes => wishes.Where(row => row.Id == id.Value), cancellationToken);
        return rows is [var row] ? TripsMapping.ToWish(row) : null;
    }

    /// <summary>
    /// Lists the wishes of a trip, with their links, their images, their attached files and their standing.
    /// </summary>
    /// <param name="trip">The trip.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>The wishes, each list in its order.</returns>
    public async Task<IReadOnlyList<Wish>> ListByTripAsync(TripId trip, CancellationToken cancellationToken)
    {
        var rows = await ReadAsync(
            wishes => wishes.Where(row => row.TripId == trip.Value).OrderBy(row => row.Position).ThenBy(row => row.Id),
            cancellationToken);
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

    /// <summary>
    /// Weighs the files of a trip, of every kind, without reading them: the same count as
    /// <see cref="TripFileVolume.Of"/>.
    /// </summary>
    /// <param name="trip">The trip, locked: no other file is added meanwhile.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>What they weigh.</returns>
    public async Task<TripFileVolume> WeighFilesAsync(TripId trip, CancellationToken cancellationToken)
    {
        var wishes = database.Wishes.Where(wish => wish.TripId == trip.Value);
        var images = await wishes.SelectMany(wish => wish.Images)
            .SumAsync(image => (long)image.ByteCount, cancellationToken);
        var attachments = await wishes.SelectMany(wish => wish.Attachments)
            .SumAsync(attachment => (long)attachment.ByteCount, cancellationToken);
        return new TripFileVolume(images + attachments);
    }

    #endregion Public Methods

    #region Private Methods

    // One query for the wishes, one for each list they hold: a single one would repeat every question for every opinion.
    // They see the same moment, so that a change of another member cannot slip in between: under the lock of a change,
    // because the others wait; outside, because they share a snapshot.
    private async Task<List<WishRow>> ReadAsync(
        Func<IQueryable<WishRow>, IQueryable<WishRow>> choose,
        CancellationToken cancellationToken)
    {
        await using var snapshot = database.Database.CurrentTransaction is null
            ? await database.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, cancellationToken)
            : null;
        var wishes = database.Wishes
            .AsNoTracking()
            .AsSplitQuery()
            .Include(row => row.Links)
            .Include(row => row.Images)
            .Include(row => row.Attachments)
            .Include(row => row.Opinions)
            .Include(row => row.Questions)
            .ThenInclude(question => question.Answers);
        return await choose(wishes).ToListAsync(cancellationToken);
    }

    #endregion Private Methods
}
