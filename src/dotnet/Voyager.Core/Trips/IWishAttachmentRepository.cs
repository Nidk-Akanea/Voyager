using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// Where the files attached to the wishes are kept, with their content: the only port that knows where it is
/// (ADR-0023). <see cref="IWishRepository"/> gives back what is known of the files with each wish, never their content.
/// </summary>
/// <remarks>
/// The same promises as <see cref="IWishImageRepository"/>: the changes of the wishes of one trip are applied one after
/// the other, whichever port makes them, and the weight of its files counts the images too. A file and its content are
/// kept together or not at all; removing a file, or deleting its wish or its trip, deletes its content.
/// </remarks>
public interface IWishAttachmentRepository
{
    /// <summary>
    /// Attaches a file to a wish, with its content, if <see cref="WishAttachments.Add"/> allows it on what the previous
    /// change left.
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="attachment">What is known of the file.</param>
    /// <param name="file">Its content.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once the file is kept, or when it already was; else, with nothing written, the refusal of
    /// <see cref="WishAttachments.Add"/>, <see cref="TripsErrors.WishNotFound"/> when the wish is gone, or
    /// <see cref="TripsErrors.IdAlreadyUsed"/> when its identifier is that of a file of another wish.
    /// </returns>
    Task<Result<Unit>> AddAsync(
        WishId wish,
        WishAttachment attachment,
        WishAttachmentFile file,
        CancellationToken cancellationToken);

    /// <summary>
    /// Renames or removes files of a wish, as a single change that decides on what the previous one left.
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="change">
    /// Gives the files as they must be, from those of the wish; or why the change is refused. It adds none. It only
    /// computes, and may run without its result being kept. A file it does not change is given back as it is.
    /// </param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once the files are kept; else, with nothing written, the refusal of the change, or
    /// <see cref="TripsErrors.WishNotFound"/> when the wish is gone.
    /// </returns>
    Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishAttachments, Result<WishAttachments>> change,
        CancellationToken cancellationToken);

    /// <summary>Reads the content of a file.</summary>
    /// <param name="wish">The wish.</param>
    /// <param name="attachment">The file.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>Its bytes; or null when the wish has no such file.</returns>
    Task<ReadOnlyMemory<byte>?> ReadAsync(
        WishId wish,
        WishAttachmentId attachment,
        CancellationToken cancellationToken);
}
