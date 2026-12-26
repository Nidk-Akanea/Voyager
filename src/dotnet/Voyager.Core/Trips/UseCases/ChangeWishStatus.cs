using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Changes the status of a wish: moves it to another column of the board, one that follows its own
/// (<see cref="WishStanding.CanBecome"/>). Any member of the group of its trip may. Rejecting a wish someone cannot do
/// without must be confirmed. The wishes attached to a destination keep their own status.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="board">Where their standing is kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class ChangeWishStatus(
    IWishRepository wishes,
    IWishBoardRepository board,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Changes the status.</summary>
    /// <param name="command">Which wish and its new status.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, a status that does not exist,
    /// <see cref="TripsErrors.StatusChangeNotAllowed"/> or <see cref="TripsErrors.RejectionNotConfirmed"/>.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Id, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        if (!Enum.IsDefined(command.Status))
        {
            return Result.Failure<Unit>(TripsErrors.Invalid(TripsErrors.STATUS_FIELD, TripsErrors.MALFORMED));
        }

        if (await board.ChangeStatusAsync(command.Id, command.Status, command.Confirmed, cancellationToken))
        {
            return Result.Success();
        }

        // Finds why: the wish was deleted meanwhile, the change must be confirmed, or it is not on the path. The last one
        // is also the answer when another member's change has just removed the reason: the caller reads the board again.
        var wish = await wishes.FindAsync(command.Id, cancellationToken);
        if (wish is null)
        {
            return Result.Failure<Unit>(TripsErrors.WishNotFound);
        }

        var isToConfirm = !command.Confirmed
            && wish.Standing.CanBecome(command.Status)
            && wish.Standing.NeedsConfirmation(command.Status);
        return Result.Failure<Unit>(isToConfirm ? TripsErrors.RejectionNotConfirmed : TripsErrors.StatusChangeNotAllowed);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which wish to move to another column.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Id">The wish.</param>
    /// <param name="Status">Its new status.</param>
    /// <param name="Confirmed">Whether the member confirmed the rejection of a wish someone cannot do without.</param>
    public sealed record Command(UserId Caller, WishId Id, WishStatus Status, bool Confirmed);

    #endregion Types
}
