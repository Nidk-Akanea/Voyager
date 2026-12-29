using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Gives a file of an image of a wish to a member of the group of its trip. The board leaves the files out: the screens ask
/// for them one by one.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="images">Where their images are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class GetWishImage(
    IWishRepository wishes,
    IWishImageRepository images,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Gives the file.</summary>
    /// <param name="command">Which file.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>Its bytes; or wish not found, or <see cref="TripsErrors.ImageNotFound"/> when the image is gone.</returns>
    public async Task<Result<ReadOnlyMemory<byte>>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<ReadOnlyMemory<byte>>(access.Error);
        }

        return await images.ReadAsync(command.Wish, command.Image, command.Size, cancellationToken) is { } content
            ? Result.Success(content)
            : Result.Failure<ReadOnlyMemory<byte>>(TripsErrors.ImageNotFound);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which file to give.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Image">The image.</param>
    /// <param name="Size">Which one of its files.</param>
    public sealed record Command(UserId Caller, WishId Wish, WishImageId Image, WishImageSize Size);

    #endregion Types
}
