using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Adds an image to a wish: any member of the group of its trip may, and becomes its author. Sent again, with the same
/// identifier and the same files, it works as the first time.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="images">Where their images are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
/// <param name="clock">The clock of the server.</param>
public sealed class AddWishImage(
    IWishRepository wishes,
    IWishImageRepository images,
    ITripRepository trips,
    IGroupMembership groups,
    IClock clock)
{
    #region Public Methods

    /// <summary>Adds the image.</summary>
    /// <param name="command">What the app sent.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, a missing identifier, a file that is not a WebP image, too heavy, too
    /// large or with hidden data, <see cref="TripsErrors.TooManyImages"/>, <see cref="TripsErrors.NoRoomLeft"/> or
    /// <see cref="TripsErrors.IdAlreadyUsed"/>.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        var files = WishImageFiles.Read(command.Image, command.Thumbnail);
        if (files.IsFailure)
        {
            return Result.Failure<Unit>(files.Error);
        }

        var image = WishImage.Create(command.Id, command.Caller, clock.GetCurrentInstant(), files.Value);
        return image.IsFailure
            ? Result.Failure<Unit>(image.Error)
            : await images.AddAsync(command.Wish, image.Value, files.Value, cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>What the app sent.</summary>
    /// <param name="Caller">The member, who becomes the author.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Id">The identifier of the image, created by the caller.</param>
    /// <param name="Image">The bytes of the image to look at.</param>
    /// <param name="Thumbnail">The bytes of its thumbnail.</param>
    public sealed record Command(
        UserId Caller,
        WishId Wish,
        WishImageId Id,
        ReadOnlyMemory<byte> Image,
        ReadOnlyMemory<byte> Thumbnail);

    #endregion Types
}
