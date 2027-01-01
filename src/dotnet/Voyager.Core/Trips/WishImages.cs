using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// The images of a wish, in the order they were added. Every member of the group adds, describes and removes them, whatever
/// the type and the status of the wish. It is immutable: each change makes another list, or says why it is refused.
/// </summary>
public sealed class WishImages
{
    #region Fields

    /// <summary>The most images of a wish.</summary>
    public const int MAXIMUM_COUNT = 10;

    /// <summary>No image.</summary>
    public static readonly WishImages None = new([]);

    #endregion Fields

    #region Public Constructors

    /// <summary>Gathers images that were already checked.</summary>
    /// <param name="images">The images, in any order.</param>
    public WishImages(IEnumerable<WishImage> images) =>
        All = [.. images.OrderBy(image => image.CreatedAt).ThenBy(image => image.Id.Value)];

    #endregion Public Constructors

    #region Properties

    /// <summary>The images, in the order they were added.</summary>
    public IReadOnlyList<WishImage> All { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>Adds an image. Sent again, the same image changes nothing.</summary>
    /// <param name="image">The image, already checked.</param>
    /// <param name="volume">What the files of the whole trip weigh, before it.</param>
    /// <returns>
    /// The images with this one; these when it is already there; or <see cref="TripsErrors.IdAlreadyUsed"/>,
    /// <see cref="TripsErrors.TooManyImages"/> or <see cref="TripsErrors.NoRoomLeft"/>.
    /// </returns>
    public Result<WishImages> Add(WishImage image, TripFileVolume volume)
    {
        ArgumentNullException.ThrowIfNull(image);
        if (Find(image.Id) is { } existing)
        {
            return existing.IsTheSameAdditionAs(image)
                ? Result.Success(this)
                : Result.Failure<WishImages>(TripsErrors.IdAlreadyUsed);
        }

        if (All.Count >= MAXIMUM_COUNT)
        {
            return Result.Failure<WishImages>(TripsErrors.TooManyImages);
        }

        return volume.HasRoomFor(image.ByteCount)
            ? Result.Success(new WishImages(All.Append(image)))
            : Result.Failure<WishImages>(TripsErrors.NoRoomLeft);
    }

    /// <summary>Changes the caption of an image. Any member may.</summary>
    /// <param name="id">The image.</param>
    /// <param name="caption">What the member typed; empty for none.</param>
    /// <param name="read">The caption they read before; null when they did not say: the last change then wins.</param>
    /// <returns>
    /// The images with this one described; these when nothing changes; or <see cref="TripsErrors.ImageNotFound"/>, why the
    /// caption is refused, or <see cref="TripsErrors.CaptionChanged"/>.
    /// </returns>
    public Result<WishImages> Describe(WishImageId id, string? caption, ReadValue<string?>? read = null)
    {
        if (Find(id) is not { } image)
        {
            return Result.Failure<WishImages>(TripsErrors.ImageNotFound);
        }

        var described = image.Describe(caption);
        if (described.IsFailure)
        {
            return Result.Failure<WishImages>(described.Error);
        }

        var merged = ReadValue.Merge(image.Caption, described.Value.Caption, read, TripsErrors.CaptionChanged);
        if (merged.IsFailure)
        {
            return Result.Failure<WishImages>(merged.Error);
        }

        return Result.Success(
            merged.Value == image.Caption
                ? this
                : new WishImages(All.Select(other => other.Id == id ? described.Value : other)));
    }

    /// <summary>Removes an image. Any member may.</summary>
    /// <param name="id">The image.</param>
    /// <param name="read">The caption they read before; null when they did not say: it is removed whatever it says.</param>
    /// <returns>
    /// The images without this one; or <see cref="TripsErrors.ImageNotFound"/> when another member already removed it, or
    /// <see cref="TripsErrors.CaptionChanged"/>.
    /// </returns>
    public Result<WishImages> Remove(WishImageId id, ReadValue<string?>? read = null)
    {
        if (Find(id) is not { } image)
        {
            return Result.Failure<WishImages>(TripsErrors.ImageNotFound);
        }

        return ReadValue.IsOutdated(image.Caption, read)
            ? Result.Failure<WishImages>(TripsErrors.CaptionChanged)
            : Result.Success(new WishImages(All.Where(other => other.Id != id)));
    }

    #endregion Public Methods

    #region Private Methods

    private WishImage? Find(WishImageId id) => All.FirstOrDefault(image => image.Id == id);

    #endregion Private Methods
}
