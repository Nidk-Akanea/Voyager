using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// The PDF files attached to a wish, in the order they were added. Every member of the group adds, renames and removes
/// them, whatever the type and the status of the wish. It is immutable: each change makes another list, or says why it
/// is refused.
/// </summary>
public sealed class WishAttachments
{
    #region Fields

    /// <summary>The most files of a wish.</summary>
    public const int MAXIMUM_COUNT = 5;

    /// <summary>No file.</summary>
    public static readonly WishAttachments None = new([]);

    #endregion Fields

    #region Public Constructors

    /// <summary>Gathers files that were already checked.</summary>
    /// <param name="attachments">The files, in any order.</param>
    public WishAttachments(IEnumerable<WishAttachment> attachments) =>
        All = [.. attachments.OrderBy(attachment => attachment.CreatedAt).ThenBy(attachment => attachment.Id.Value)];

    #endregion Public Constructors

    #region Properties

    /// <summary>The files, in the order they were added.</summary>
    public IReadOnlyList<WishAttachment> All { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>Adds a file. Sent again, the same file changes nothing.</summary>
    /// <param name="attachment">The file, already checked.</param>
    /// <param name="volume">What the files of the whole trip weigh, before it.</param>
    /// <returns>
    /// The files with this one; these when it is already there; or <see cref="TripsErrors.IdAlreadyUsed"/>,
    /// <see cref="TripsErrors.TooManyAttachments"/> or <see cref="TripsErrors.NoRoomLeft"/>.
    /// </returns>
    public Result<WishAttachments> Add(WishAttachment attachment, TripFileVolume volume)
    {
        ArgumentNullException.ThrowIfNull(attachment);
        if (Find(attachment.Id) is { } existing)
        {
            return existing.IsTheSameAdditionAs(attachment)
                ? Result.Success(this)
                : Result.Failure<WishAttachments>(TripsErrors.IdAlreadyUsed);
        }

        if (All.Count >= MAXIMUM_COUNT)
        {
            return Result.Failure<WishAttachments>(TripsErrors.TooManyAttachments);
        }

        return volume.HasRoomFor(attachment.ByteCount)
            ? Result.Success(new WishAttachments(All.Append(attachment)))
            : Result.Failure<WishAttachments>(TripsErrors.NoRoomLeft);
    }

    /// <summary>Finds a file.</summary>
    /// <param name="id">The file.</param>
    /// <returns>What is known of it; null when it is not there.</returns>
    public WishAttachment? Find(WishAttachmentId id) => All.FirstOrDefault(attachment => attachment.Id == id);

    /// <summary>Removes a file. Any member may.</summary>
    /// <param name="id">The file.</param>
    /// <param name="read">The name they read before; null when they did not say: it is removed whatever its name.</param>
    /// <returns>
    /// The files without this one; or <see cref="TripsErrors.AttachmentNotFound"/> when another member already removed
    /// it, or <see cref="TripsErrors.AttachmentNameChanged"/>.
    /// </returns>
    public Result<WishAttachments> Remove(WishAttachmentId id, ReadValue<string>? read = null)
    {
        if (Find(id) is not { } attachment)
        {
            return Result.Failure<WishAttachments>(TripsErrors.AttachmentNotFound);
        }

        return ReadValue.IsOutdated(attachment.Name, read)
            ? Result.Failure<WishAttachments>(TripsErrors.AttachmentNameChanged)
            : Result.Success(new WishAttachments(All.Where(other => other.Id != id)));
    }

    /// <summary>Changes the name of a file. Any member may.</summary>
    /// <param name="id">The file.</param>
    /// <param name="name">What the member typed.</param>
    /// <param name="read">The name they read before; null when they did not say: the last change then wins.</param>
    /// <returns>
    /// The files with this one renamed; these when nothing changes; or <see cref="TripsErrors.AttachmentNotFound"/>, why
    /// the name is refused, or <see cref="TripsErrors.AttachmentNameChanged"/>.
    /// </returns>
    public Result<WishAttachments> Rename(WishAttachmentId id, string? name, ReadValue<string>? read = null)
    {
        if (Find(id) is not { } attachment)
        {
            return Result.Failure<WishAttachments>(TripsErrors.AttachmentNotFound);
        }

        var renamed = attachment.Rename(name);
        if (renamed.IsFailure)
        {
            return Result.Failure<WishAttachments>(renamed.Error);
        }

        var merged = ReadValue.Merge(
            attachment.Name, renamed.Value.Name, read, TripsErrors.AttachmentNameChanged);
        if (merged.IsFailure)
        {
            return Result.Failure<WishAttachments>(merged.Error);
        }

        return Result.Success(
            merged.Value == attachment.Name
                ? this
                : new WishAttachments(All.Select(other => other.Id == id ? renamed.Value : other)));
    }

    #endregion Public Methods
}
