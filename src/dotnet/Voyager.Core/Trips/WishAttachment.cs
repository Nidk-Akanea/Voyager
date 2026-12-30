using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// What is known of a PDF file a member attached to a wish; its content is kept apart
/// (<see cref="WishAttachmentFile"/>). It is immutable: another name makes another one, or says why it is refused.
/// </summary>
/// <remarks>Personal data, since a name may name someone: this is not a record, whose text would show it.</remarks>
public sealed class WishAttachment
{
    #region Fields

    /// <summary>The most characters of a name.</summary>
    public const int MAXIMUM_NAME_LENGTH = 100;

    private const string EXTENSION = ".pdf";

    #endregion Fields

    #region Private Constructors

    private WishAttachment(
        WishAttachmentId id,
        UserId authorId,
        Instant createdAt,
        string name,
        int byteCount,
        string fingerprint)
    {
        Id = id;
        AuthorId = authorId;
        CreatedAt = createdAt;
        Name = name;
        ByteCount = byteCount;
        Fingerprint = fingerprint;
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>The member who added it. Another name does not change it.</summary>
    public UserId AuthorId { get; }

    /// <summary>What it weighs.</summary>
    public int ByteCount { get; }

    /// <summary>When it was added.</summary>
    public Instant CreatedAt { get; }

    /// <summary>What tells its content from any other (<see cref="WishAttachmentFile.ComputeFingerprint"/>).</summary>
    public string Fingerprint { get; }

    /// <summary>The identifier.</summary>
    public WishAttachmentId Id { get; }

    /// <summary>What the members call it: the name of the file, until one of them changes it.</summary>
    public string Name { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>
    /// Makes the file a member attaches, under the name it has on their computer.
    /// </summary>
    /// <param name="id">The identifier, created by the caller.</param>
    /// <param name="author">The member.</param>
    /// <param name="createdAt">When. Kept to the microsecond, as the storage does.</param>
    /// <param name="fileName">
    /// The name of the file. The end of a name too long is left out, but not its extension: the member did not type it.
    /// </param>
    /// <param name="file">Its content, already checked.</param>
    /// <returns>The file; or why it is refused.</returns>
    public static Result<WishAttachment> Create(
        WishAttachmentId id,
        UserId author,
        Instant createdAt,
        string? fileName,
        WishAttachmentFile file)
    {
        ArgumentNullException.ThrowIfNull(file);
        if (id.Value == Guid.Empty)
        {
            return Result.Failure<WishAttachment>(TripsErrors.Invalid(TripsErrors.ID_FIELD, TripsErrors.REQUIRED));
        }

        var name = ReadName(ShortenFileName(CleanText.Clean(fileName)));
        return name.IsFailure
            ? Result.Failure<WishAttachment>(name.Error)
            : Result.Success(new WishAttachment(
                id,
                author,
                StoredInstant.From(createdAt),
                name.Value,
                file.Content.Length,
                file.ComputeFingerprint()));
    }

    /// <summary>
    /// Rebuilds a file that was already checked, as the storage gives it back.
    /// </summary>
    /// <param name="id">The identifier.</param>
    /// <param name="author">The member who added it.</param>
    /// <param name="createdAt">When it was added.</param>
    /// <param name="name">The name.</param>
    /// <param name="byteCount">What it weighs.</param>
    /// <param name="fingerprint">What tells its content from any other.</param>
    /// <returns>The file.</returns>
    public static WishAttachment Restore(
        WishAttachmentId id,
        UserId author,
        Instant createdAt,
        string name,
        int byteCount,
        string fingerprint) =>
        new(id, author, createdAt, name, byteCount, fingerprint);

    /// <summary>
    /// Whether another file is this one, sent again: whatever its name, which may have changed since.
    /// </summary>
    /// <param name="other">The other file.</param>
    /// <returns>True when it has the same identifier, the same author and the same content.</returns>
    public bool IsTheSameAdditionAs(WishAttachment other) =>
        other is not null && Id == other.Id && AuthorId == other.AuthorId && Fingerprint == other.Fingerprint;

    /// <summary>Changes the name.</summary>
    /// <param name="name">What the member typed.</param>
    /// <returns>The file with it; this one when nothing changes; or why it is refused: empty, or too long.</returns>
    public Result<WishAttachment> Rename(string? name)
    {
        var read = ReadName(name);
        if (read.IsFailure)
        {
            return Result.Failure<WishAttachment>(read.Error);
        }

        return Result.Success(
            read.Value == Name
                ? this
                : new WishAttachment(Id, AuthorId, CreatedAt, read.Value, ByteCount, Fingerprint));
    }

    #endregion Public Methods

    #region Private Methods

    private static string ShortenFileName(string cleaned)
    {
        if (!TextField.IsTooLong(cleaned, MAXIMUM_NAME_LENGTH)
            || !cleaned.EndsWith(EXTENSION, StringComparison.OrdinalIgnoreCase))
        {
            return TextField.Shorten(cleaned, MAXIMUM_NAME_LENGTH);
        }

        var start = cleaned[..^EXTENSION.Length];
        return TextField.Shorten(start, MAXIMUM_NAME_LENGTH - EXTENSION.Length) + cleaned[^EXTENSION.Length..];
    }

    private static Result<string> ReadName(string? name)
    {
        var read = TextField.Validate(name, TripsErrors.ATTACHMENT_NAME_FIELD, MAXIMUM_NAME_LENGTH, required: true);
        return read.IsFailure ? Result.Failure<string>(read.Error) : Result.Success(read.Value!);
    }

    #endregion Private Methods
}
