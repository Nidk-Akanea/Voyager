using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Gives a file attached to a wish, with its name, to a member of the group of its trip who saves it on their computer.
/// The board leaves the content out.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="attachments">Where their attached files are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class GetWishAttachment(
    IWishRepository wishes,
    IWishAttachmentRepository attachments,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Gives the file.</summary>
    /// <param name="command">Which file.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Its name and its bytes; or wish not found, or <see cref="TripsErrors.AttachmentNotFound"/> when the file is
    /// gone.
    /// </returns>
    public async Task<Result<NamedFile>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(
            wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<NamedFile>(access.Error);
        }

        // Another member may remove the file between the two readings.
        return access.Value.Attachments.Find(command.Attachment) is { } attachment
            && await attachments.ReadAsync(command.Wish, command.Attachment, cancellationToken) is { } content
                ? Result.Success(new NamedFile(attachment.Name, content))
                : Result.Failure<NamedFile>(TripsErrors.AttachmentNotFound);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which file to give.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Attachment">The file.</param>
    public sealed record Command(UserId Caller, WishId Wish, WishAttachmentId Attachment);

    /// <summary>A file and what the members call it.</summary>
    /// <param name="Name">Its name.</param>
    /// <param name="Content">Its bytes, as they were sent.</param>
    /// <remarks>Personal data: the text of a record would write the name.</remarks>
    public sealed record NamedFile(string Name, ReadOnlyMemory<byte> Content)
    {
        /// <summary>The name of the type, and nothing of what it holds.</summary>
        /// <returns>The name of the type.</returns>
        public override string ToString() => nameof(NamedFile);
    }

    #endregion Types
}
