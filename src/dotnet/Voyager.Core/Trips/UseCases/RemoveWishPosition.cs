using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Removes the position of a wish: any member of the group of its trip may. Removing one it does not have changes nothing,
/// and one that another member changed since the caller read it is not removed.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class RemoveWishPosition(IWishRepository wishes, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Removes the position.</summary>
    /// <param name="command">Which wish.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>Nothing; or <see cref="TripsErrors.WishNotFound"/> or <see cref="TripsErrors.PositionChanged"/>.</returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        return access.IsFailure
            ? Result.Failure<Unit>(access.Error)
            : await wishes.ChangePositionAsync(command.Wish, position: null, command.Read, cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which wish loses its position.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Read">The position the member read before; null to remove whatever is there.</param>
    public sealed record Command(UserId Caller, WishId Wish, ReadValue<GeoPoint?>? Read = null);

    #endregion Types
}
