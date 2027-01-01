using Microsoft.EntityFrameworkCore;

using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The status of the wishes and the opinions of the members, kept in PostgreSQL. Its changes wait for those of the other
/// repositories of the wishes on the same trip, and the other way round (<see cref="WishTable"/>): the rules of the core
/// are checked on what is really there.
/// </summary>
/// <param name="database">The database of the request.</param>
public sealed class WishBoardRepository(VoyagerDbContext database) : IWishBoardRepository
{
    #region Fields

    private readonly WishTable _table = new(database);

    #endregion Fields

    #region Public Methods

    /// <inheritdoc />
    public async Task<Result<Unit>> ChangeStatusAsync(
        WishId wish,
        Func<Wish, int, Result<WishStatus>> decide,
        CancellationToken cancellationToken)
    {
        // What is said when the change finds no wish to decide on.
        var outcome = Result.Failure<WishStatus>(TripsErrors.WishNotFound);
        await _table.ChangeAsync(
            wish,
            async found =>
            {
                // Read under the lock of the trip, which a change of the threshold waits for.
                var threshold = await database.Trips
                    .Where(row => row.Id == found.TripId.Value)
                    .Select(row => row.AgreementThreshold)
                    .SingleAsync(cancellationToken);
                outcome = decide(found, threshold);
                if (outcome.IsFailure)
                {
                    return false;
                }

                var status = outcome.Value;
                await database.Wishes.Where(row => row.Id == wish.Value)
                    .ExecuteUpdateAsync(changes => changes.SetProperty(row => row.Status, status), cancellationToken);
                return true;
            },
            cancellationToken);
        return outcome.IsSuccess ? Result.Success() : Result.Failure<Unit>(outcome.Error);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyDictionary<TripId, int>> CountAwaitingOpinionAsync(
        IReadOnlyCollection<TripId> trips,
        UserId member,
        CancellationToken cancellationToken)
    {
        var tripIds = trips.Select(trip => trip.Value).ToArray();
        var statuses = WishBoard.AwaitingOpinions.ToArray();
        var counts = await database.Wishes
            .Where(row => tripIds.Contains(row.TripId)
                && statuses.Contains(row.Status)
                && !row.Opinions.Any(opinion => opinion.MemberId == member.Value))
            .GroupBy(row => row.TripId)
            .Select(ofTrip => new { TripId = ofTrip.Key, Count = ofTrip.Count() })
            .ToListAsync(cancellationToken);
        return counts.ToDictionary(row => new TripId(row.TripId), row => row.Count);
    }

    /// <inheritdoc />
    public Task<bool> GiveOpinionAsync(WishId wish, WishOpinion opinion, CancellationToken cancellationToken) =>
        _table.ChangeAsync(
            wish,
            async found =>
            {
                var wishes = await _table.ListByTripAsync(found.TripId, cancellationToken);
                if (!WishBoard.Allows(wishes, found, opinion))
                {
                    return false;
                }

                // Plain SQL, since EF Core has no upsert: a first opinion and a changed one are the same statement.
                await database.Database.ExecuteSqlAsync(
                    $"""
                    INSERT INTO wish_opinions (wish_id, member_id, level, comment)
                    VALUES ({wish.Value}, {opinion.MemberId.Value}, {(int)opinion.Level}, {opinion.Comment})
                    ON CONFLICT (wish_id, member_id) DO UPDATE SET level = EXCLUDED.level, comment = EXCLUDED.comment
                    """,
                    cancellationToken);
                return true;
            },
            cancellationToken);

    /// <inheritdoc />
    public Task<bool> WithdrawOpinionAsync(WishId wish, UserId member, CancellationToken cancellationToken) =>
        _table.ChangeAsync(
            wish,
            async _ =>
            {
                await database.WishOpinions
                    .Where(row => row.WishId == wish.Value && row.MemberId == member.Value)
                    .ExecuteDeleteAsync(cancellationToken);
                return true;
            },
            cancellationToken);

    #endregion Public Methods
}
