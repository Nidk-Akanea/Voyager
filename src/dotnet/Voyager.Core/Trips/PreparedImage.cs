using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// An image as the app prepared it before sending it: a still WebP image, reduced, which holds nothing but what is needed to
/// draw it (ADR-0023). The core checks it, and never changes it.
/// </summary>
/// <remarks>Personal data: this is not a record, whose text could show it.</remarks>
public sealed class PreparedImage
{
    #region Fields

    /// <summary>The most bytes of an image to look at: 2 MiB.</summary>
    public const int MAXIMUM_BYTES = 2 * 1024 * 1024;

    /// <summary>The most pixels of the longest side of an image to look at.</summary>
    public const int MAXIMUM_SIDE = 2048;

    /// <summary>The most bytes of a thumbnail: 100 KiB.</summary>
    public const int MAXIMUM_THUMBNAIL_BYTES = 100 * 1024;

    /// <summary>The most pixels of the longest side of a thumbnail.</summary>
    public const int MAXIMUM_THUMBNAIL_SIDE = 320;

    #endregion Fields

    #region Private Constructors

    private PreparedImage(ReadOnlyMemory<byte> content, int width, int height)
    {
        Content = content;
        Width = width;
        Height = height;
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>The bytes of the file.</summary>
    public ReadOnlyMemory<byte> Content { get; }

    /// <summary>The height, in pixels.</summary>
    public int Height { get; }

    /// <summary>The width, in pixels.</summary>
    public int Width { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>Checks an image to look at.</summary>
    /// <param name="content">The bytes the app sent, which no one writes to any more.</param>
    /// <returns>The image; or why it is refused: too heavy, too large, with hidden data, or not a WebP image.</returns>
    public static Result<PreparedImage> ReadFull(ReadOnlyMemory<byte> content) =>
        Read(content, TripsErrors.IMAGE_FIELD, MAXIMUM_BYTES, MAXIMUM_SIDE);

    /// <summary>Checks a thumbnail.</summary>
    /// <param name="content">The bytes the app sent, which no one writes to any more.</param>
    /// <returns>The thumbnail; or why it is refused, as for <see cref="ReadFull"/>.</returns>
    public static Result<PreparedImage> ReadThumbnail(ReadOnlyMemory<byte> content) =>
        Read(content, TripsErrors.THUMBNAIL_FIELD, MAXIMUM_THUMBNAIL_BYTES, MAXIMUM_THUMBNAIL_SIDE);

    #endregion Public Methods

    #region Private Methods

    private static Result<PreparedImage> Read(ReadOnlyMemory<byte> content, string field, int maximumBytes, int maximumSide)
    {
        if (content.Length > maximumBytes)
        {
            return Refuse(TripsErrors.TOO_LARGE);
        }

        var file = WebPFile.Read(content.Span);
        return file.Kind switch
        {
            WebPFileKind.HiddenData => Refuse(TripsErrors.HAS_HIDDEN_DATA),
            WebPFileKind.Image when Math.Max(file.Width, file.Height) > maximumSide => Refuse(TripsErrors.OUT_OF_RANGE),
            WebPFileKind.Image => Result.Success(new PreparedImage(content, file.Width, file.Height)),
            _ => Refuse(TripsErrors.NOT_AN_IMAGE),
        };

        Result<PreparedImage> Refuse(string reason) => Result.Failure<PreparedImage>(TripsErrors.Invalid(field, reason));
    }

    #endregion Private Methods
}
