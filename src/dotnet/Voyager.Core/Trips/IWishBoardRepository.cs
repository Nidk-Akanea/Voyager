using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// Where the status of the wishes and the opinions of the members are kept. <see cref="IWishQuestionRepository"/> keeps
/// the questions, and <see cref="IWishRepository"/> what the wishes say; it gives them back with their whole standing.
/// </summary>
/// <remarks>
/// The same promises as <see cref="IWishRepository"/>: the changes of the wishes of one trip, those of the six ports
/// together, are applied one after the other. Two opinions sent at the same time cannot both pass a limit that only
/// leaves room for one. A change of standing touches nothing else, and no other change touches the standing. Deleting a
/// wish deletes its opinions.
/// </remarks>
public interface IWishBoardRepository
{
    /// <summary>
    /// Changes the status of a wish, as a single change that decides on what the previous one left: the wish, and the
    /// threshold of its trip, which does not change either in between.
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="decide">
    /// Gives the new status, or why it is refused (<see cref="Wish.DecideStatus"/>), from the wish and from the threshold
    /// of its trip (<see cref="Trip.AgreementThreshold"/>). It only computes, and may run more than once.
    /// </param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once the wish has the status; the refusal of <paramref name="decide"/>; or
    /// <see cref="TripsErrors.WishNotFound"/> when the wish is gone.
    /// </returns>
    Task<Result<Unit>> ChangeStatusAsync(
        WishId wish,
        Func<Wish, int, Result<WishStatus>> decide,
        CancellationToken cancellationToken);

    /// <summary>
    /// Counts the wishes that await the opinion of a member: those whose status awaits opinions
    /// (<see cref="WishBoard.AwaitingOpinions"/>) and that have none of this member.
    /// </summary>
    /// <param name="trips">The trips.</param>
    /// <param name="member">The member.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>How many for each trip; a trip without any is left out.</returns>
    Task<IReadOnlyDictionary<TripId, int>> CountAwaitingOpinionAsync(
        IReadOnlyCollection<TripId> trips,
        UserId member,
        CancellationToken cancellationToken);

    /// <summary>
    /// Keeps the opinion of a member on a wish, in place of the one they had, as a single change that checks again that
    /// it is allowed (<see cref="WishBoard.Allows"/>). The opinions of the others do not change.
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="opinion">The opinion, already checked.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>True once the opinion is kept; false when the wish is gone or when the opinion is not allowed.</returns>
    Task<bool> GiveOpinionAsync(WishId wish, WishOpinion opinion, CancellationToken cancellationToken);

    /// <summary>Withdraws the opinion of a member on a wish, with its comment.</summary>
    /// <param name="wish">The wish.</param>
    /// <param name="member">The member. Nothing happens when they gave none.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>True once the member has no opinion on the wish; false when the wish is gone.</returns>
    Task<bool> WithdrawOpinionAsync(WishId wish, UserId member, CancellationToken cancellationToken);
}
