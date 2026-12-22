using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Detaches a wish from its destination: it goes back to the end of the main list. Any member of the group of its trip
/// may; a wish attached to nothing stays where it is.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class DetachWish(IWishRepository wishes, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Detaches the wish.</summary>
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
        return await wishes.DetachAsync(command.Id, cancellationToken)
            ? Result.Success()
            : Result.Failure<Unit>(TripsErrors.WishNotFound);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which wish to detach.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Id">The wish.</param>
    public sealed record Command(UserId Caller, WishId Id);

    #endregion Types
}
