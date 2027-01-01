using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Removes a link from a wish: any member of the group of its trip may, whoever added it.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="links">Where their links are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class RemoveWishLink(
    IWishRepository wishes,
    IWishLinkRepository links,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Removes the link.</summary>
    /// <param name="command">Which link.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, <see cref="TripsErrors.LinkNotFound"/> when it is already gone, or
    /// <see cref="TripsErrors.LinkChanged"/> when another member changed it since.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        return await links.ChangeAsync(command.Wish, present => present.Remove(command.Link, command.Read), cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which link to remove.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Link">The link.</param>
    /// <param name="Read">What the member read before; null to remove it whatever it is now.</param>
    public sealed record Command(UserId Caller, WishId Wish, WishLinkId Link, WishLinkText? Read = null);

    #endregion Types
}
