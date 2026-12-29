using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// What is known of an image a member added to a wish; its files are kept apart (<see cref="WishImageFiles"/>). It is
/// immutable: another caption makes another one, or says why it is refused.
/// </summary>
/// <remarks>Personal data, since a caption may name someone: this is not a record, whose text would show it.</remarks>
public sealed class WishImage
{
    #region Fields

    /// <summary>The most characters of a caption.</summary>
    public const int MAXIMUM_CAPTION_LENGTH = 100;

    #endregion Fields

    #region Private Constructors

    private WishImage(
        WishImageId id,
        UserId authorId,
        Instant createdAt,
        string? caption,
        int width,
        int height,
        int byteCount,
        string fingerprint)
    {
        Id = id;
        AuthorId = authorId;
        CreatedAt = createdAt;
        Caption = caption;
        Width = width;
        Height = height;
        ByteCount = byteCount;
        Fingerprint = fingerprint;
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>The member who added it. Another caption does not change it.</summary>
    public UserId AuthorId { get; }

    /// <summary>What its files weigh together.</summary>
    public int ByteCount { get; }

    /// <summary>What it shows, as a member says it, and a screen reader too; null for none.</summary>
    public string? Caption { get; }

    /// <summary>When it was added, not when the photo was taken.</summary>
    public Instant CreatedAt { get; }

    /// <summary>What tells its files from any others (<see cref="WishImageFiles.ComputeFingerprint"/>).</summary>
    public string Fingerprint { get; }

    /// <summary>The height of the image to look at, in pixels.</summary>
    public int Height { get; }

    /// <summary>The identifier.</summary>
    public WishImageId Id { get; }

    /// <summary>The width of the image to look at, in pixels.</summary>
    public int Width { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>
    /// Makes the image a member adds, without a caption.
    /// </summary>
    /// <param name="id">The identifier, created by the caller.</param>
    /// <param name="author">The member.</param>
    /// <param name="createdAt">When. Kept to the microsecond, as the storage does.</param>
    /// <param name="files">Its files, already checked.</param>
    /// <returns>The image; or why it is refused.</returns>
    public static Result<WishImage> Create(WishImageId id, UserId author, Instant createdAt, WishImageFiles files)
    {
        ArgumentNullException.ThrowIfNull(files);
        return id.Value == Guid.Empty
            ? Result.Failure<WishImage>(TripsErrors.Invalid(TripsErrors.ID_FIELD, TripsErrors.REQUIRED))
            : Result.Success(new WishImage(
                id,
                author,
                StoredInstant.From(createdAt),
                caption: null,
                files.Full.Width,
                files.Full.Height,
                files.ByteCount,
                files.ComputeFingerprint()));
    }

    /// <summary>
    /// Rebuilds an image that was already checked, as the storage gives it back.
    /// </summary>
    /// <param name="id">The identifier.</param>
    /// <param name="author">The member who added it.</param>
    /// <param name="createdAt">When it was added.</param>
    /// <param name="caption">The caption; null for none.</param>
    /// <param name="width">The width, in pixels.</param>
    /// <param name="height">The height, in pixels.</param>
    /// <param name="byteCount">What its files weigh together.</param>
    /// <param name="fingerprint">What tells its files from any others.</param>
    /// <returns>The image.</returns>
    public static WishImage Restore(
        WishImageId id,
        UserId author,
        Instant createdAt,
        string? caption,
        int width,
        int height,
        int byteCount,
        string fingerprint) =>
        new(id, author, createdAt, caption, width, height, byteCount, fingerprint);

    /// <summary>Changes the caption.</summary>
    /// <param name="caption">What the member typed; empty for none.</param>
    /// <returns>The image with it; this one when nothing changes; or why it is refused.</returns>
    public Result<WishImage> Describe(string? caption)
    {
        var cleaned = TextField.Validate(caption, TripsErrors.CAPTION_FIELD, MAXIMUM_CAPTION_LENGTH, required: false);
        if (cleaned.IsFailure)
        {
            return Result.Failure<WishImage>(cleaned.Error);
        }

        return Result.Success(
            cleaned.Value == Caption
                ? this
                : new WishImage(Id, AuthorId, CreatedAt, cleaned.Value, Width, Height, ByteCount, Fingerprint));
    }

    /// <summary>
    /// Whether another image is this one, sent again: whatever its caption, which may have changed since.
    /// </summary>
    /// <param name="other">The other image.</param>
    /// <returns>True when it has the same identifier, the same author and the same files.</returns>
    public bool IsTheSameAdditionAs(WishImage other) =>
        other is not null && Id == other.Id && AuthorId == other.AuthorId && Fingerprint == other.Fingerprint;

    #endregion Public Methods
}
