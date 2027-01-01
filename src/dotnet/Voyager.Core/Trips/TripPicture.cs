using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// A picture the group added to a trip, to put it behind the trip instead of one of the collection
/// (<see cref="Backdrop"/>). What is known of it, without its files (<see cref="ImageFiles"/>). It never changes.
/// </summary>
public sealed class TripPicture
{
    #region Private Constructors

    private TripPicture(TripPictureId id, UserId authorId, Instant createdAt, int byteCount, string fingerprint)
    {
        Id = id;
        AuthorId = authorId;
        CreatedAt = createdAt;
        ByteCount = byteCount;
        Fingerprint = fingerprint;
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>The member who added it.</summary>
    public UserId AuthorId { get; }

    /// <summary>What its files weigh together.</summary>
    public int ByteCount { get; }

    /// <summary>When it was added, not when the photo was taken, which no one knows any more.</summary>
    public Instant CreatedAt { get; }

    /// <summary>What tells its files from any others (<see cref="ImageFiles.ComputeFingerprint"/>).</summary>
    public string Fingerprint { get; }

    /// <summary>The identifier.</summary>
    public TripPictureId Id { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>Makes the picture a member adds.</summary>
    /// <param name="id">The identifier the app made.</param>
    /// <param name="author">The member.</param>
    /// <param name="createdAt">When. Kept to the microsecond, as the storage does.</param>
    /// <param name="files">Its files, already checked.</param>
    /// <returns>The picture; or why it is refused: an empty identifier.</returns>
    public static Result<TripPicture> Create(TripPictureId id, UserId author, Instant createdAt, ImageFiles files)
    {
        ArgumentNullException.ThrowIfNull(files);
        return id.Value == Guid.Empty
            ? Result.Failure<TripPicture>(TripsErrors.Invalid(TripsErrors.ID_FIELD, TripsErrors.REQUIRED))
            : Result.Success(new TripPicture(
                id, author, StoredInstant.From(createdAt), files.ByteCount, files.ComputeFingerprint()));
    }

    /// <summary>Rebuilds a picture that was already checked, as the storage gives it back.</summary>
    /// <param name="id">The identifier.</param>
    /// <param name="author">The member who added it.</param>
    /// <param name="createdAt">When it was added.</param>
    /// <param name="byteCount">What its files weigh together.</param>
    /// <param name="fingerprint">What tells its files from any others.</param>
    /// <returns>The picture.</returns>
    public static TripPicture Restore(
        TripPictureId id,
        UserId author,
        Instant createdAt,
        int byteCount,
        string fingerprint) =>
        new(id, author, createdAt, byteCount, fingerprint);

    /// <summary>Whether another addition is this one, sent again.</summary>
    /// <param name="other">The other addition.</param>
    /// <returns>True for the same identifier, author and files.</returns>
    public bool IsTheSameAdditionAs(TripPicture other) =>
        other is not null && Id == other.Id && AuthorId == other.AuthorId && Fingerprint == other.Fingerprint;

    #endregion Public Methods
}
