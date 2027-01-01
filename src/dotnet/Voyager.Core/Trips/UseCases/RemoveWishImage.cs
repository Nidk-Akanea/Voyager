using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Removes an image from a wish: any member of the group of its trip may, whoever added it. Its files go with it, for good.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="images">Where their images are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class RemoveWishImage(
    IWishRepository wishes,
    IWishImageRepository images,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Removes the image.</summary>
    /// <param name="command">Which image.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, <see cref="TripsErrors.ImageNotFound"/> when it is already gone, or
    /// <see cref="TripsErrors.CaptionChanged"/> when another member changed it since.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        return await images.ChangeAsync(command.Wish, present => present.Remove(command.Image, command.Read), cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which image to remove.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Image">The image.</param>
    /// <param name="Read">The caption the member read before; null to remove it whatever it is now.</param>
    public sealed record Command(UserId Caller, WishId Wish, WishImageId Image, ReadValue<string?>? Read = null);

    #endregion Types
}
