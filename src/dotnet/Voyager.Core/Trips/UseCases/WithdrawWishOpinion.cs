using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Withdraws the opinion of the caller on a wish, with its comment: it no longer counts. Withdrawing none is not an error.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="board">Where their standing is kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class WithdrawWishOpinion(
    IWishRepository wishes,
    IWishBoardRepository board,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Withdraws the opinion.</summary>
    /// <param name="command">Which wish.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>Nothing; or <see cref="TripsErrors.WishNotFound"/>.</returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Id, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        // Deleted by another member meanwhile: say so, rather than a success that changed nothing.
        return await board.WithdrawOpinionAsync(command.Id, command.Caller, cancellationToken)
            ? Result.Success()
            : Result.Failure<Unit>(TripsErrors.WishNotFound);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which wish to withdraw the opinion from.</summary>
    /// <param name="Caller">The member, whose opinion it is.</param>
    /// <param name="Id">The wish.</param>
    public sealed record Command(UserId Caller, WishId Id);

    #endregion Types
}
