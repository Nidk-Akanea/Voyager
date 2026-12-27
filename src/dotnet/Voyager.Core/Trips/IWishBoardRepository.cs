using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// Where the status of the wishes and the opinions of the members are kept. <see cref="IWishQuestionRepository"/> keeps
/// the questions, and <see cref="IWishRepository"/> what the wishes say; it gives them back with their whole standing.
/// </summary>
/// <remarks>
/// The same promises as <see cref="IWishRepository"/>: the changes of the wishes of one trip, those of the three ports
/// together, are applied one after the other. Two opinions sent at the same time cannot both pass a limit that only
/// leaves room for one. A change of standing touches nothing else, and no other change touches the standing. Deleting a
/// wish deletes its opinions.
/// </remarks>
public interface IWishBoardRepository
{
    /// <summary>
    /// Changes the status of a wish, as a single change that checks whether the wish can take it
    /// (<see cref="WishStanding.CanBecome"/>) and whether it must be confirmed
    /// (<see cref="WishStanding.NeedsConfirmation"/>).
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="status">The new status.</param>
    /// <param name="confirmed">Whether the member confirmed the change.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// True once the wish has the status; false when it is gone, when it cannot take the status from the one it has, or
    /// when the change must be confirmed first.
    /// </returns>
    Task<bool> ChangeStatusAsync(WishId wish, WishStatus status, bool confirmed, CancellationToken cancellationToken);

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
