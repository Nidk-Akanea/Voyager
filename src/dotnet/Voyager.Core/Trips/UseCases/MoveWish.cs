using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Moves a wish to another place in its list (the main list, or the list of its destination); the others keep their
/// order. Any member of the group of its trip may.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class MoveWish(IWishRepository wishes, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Moves the wish.</summary>
    /// <param name="command">Which wish and where.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>Nothing; or why it is refused: wish not found, or a place before the first.</returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Id, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        if (command.Position < 0)
        {
            return Result.Failure<Unit>(TripsErrors.Invalid(TripsErrors.POSITION_FIELD, TripsErrors.MALFORMED));
        }

        // Deleted by another member meanwhile: say so, rather than a success that changed nothing.
        return await wishes.MoveAsync(command.Id, command.Position, cancellationToken)
            ? Result.Success()
            : Result.Failure<Unit>(TripsErrors.WishNotFound);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which wish to move.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Id">The wish.</param>
    /// <param name="Position">Its new place in its list, from 0; past the end, it goes last.</param>
    public sealed record Command(UserId Caller, WishId Id, int Position);

    #endregion Types
}
