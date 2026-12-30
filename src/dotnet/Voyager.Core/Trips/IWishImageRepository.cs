using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// Where the images of the wishes are kept, with their files: the only port that knows where the files are (ADR-0023).
/// <see cref="IWishRepository"/> gives back what is known of the images with each wish, never their files.
/// </summary>
/// <remarks>
/// The same promises as <see cref="IWishBoardRepository"/>: the changes of the wishes of one trip, those of the six
/// ports together, are applied one after the other. Two members who each add an image at the same time keep both. An
/// image and its files are kept together or not at all; removing an image, or deleting its wish or its trip, deletes
/// its files.
/// </remarks>
public interface IWishImageRepository
{
    /// <summary>
    /// Adds an image to a wish, with its files, if <see cref="WishImages.Add"/> allows it on what the previous change left.
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="image">The image.</param>
    /// <param name="files">Its files.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once the image is kept, or when it already was; else, with nothing written, the refusal of
    /// <see cref="WishImages.Add"/>, <see cref="TripsErrors.WishNotFound"/> when the wish is gone, or
    /// <see cref="TripsErrors.IdAlreadyUsed"/> when its identifier is that of an image of another wish.
    /// </returns>
    Task<Result<Unit>> AddAsync(WishId wish, WishImage image, WishImageFiles files, CancellationToken cancellationToken);

    /// <summary>
    /// Describes or removes images of a wish, as a single change that decides on what the previous one left.
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="change">
    /// Gives the images as they must be, from those of the wish; or why the change is refused. It adds none. It only
    /// computes, and may run without its result being kept. An image it does not change is given back as it is.
    /// </param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once the images are kept; else, with nothing written, the refusal of the change, or
    /// <see cref="TripsErrors.WishNotFound"/> when the wish is gone.
    /// </returns>
    Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishImages, Result<WishImages>> change,
        CancellationToken cancellationToken);

    /// <summary>Reads a file of an image.</summary>
    /// <param name="wish">The wish.</param>
    /// <param name="image">The image.</param>
    /// <param name="size">Which one of its files.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>Its bytes; or null when the wish has no such image.</returns>
    Task<ReadOnlyMemory<byte>?> ReadAsync(
        WishId wish,
        WishImageId image,
        WishImageSize size,
        CancellationToken cancellationToken);
}
