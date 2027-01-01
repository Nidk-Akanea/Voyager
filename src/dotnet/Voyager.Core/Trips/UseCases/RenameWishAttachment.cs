using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Changes the name of a file attached to a wish: any member of the group of its trip may, whoever added it. When
/// another member changed it since the caller read it, nothing is written.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="attachments">Where their attached files are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class RenameWishAttachment(
    IWishRepository wishes,
    IWishAttachmentRepository attachments,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Changes the name.</summary>
    /// <param name="command">What the member typed.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, <see cref="TripsErrors.AttachmentNotFound"/> when it is gone, a
    /// name empty or too long, or <see cref="TripsErrors.AttachmentNameChanged"/>.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(
            wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        return await attachments.ChangeAsync(
            command.Wish, present => present.Rename(command.Attachment, command.Name, command.Read), cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>What the member typed.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Attachment">The file.</param>
    /// <param name="Name">Its new name.</param>
    /// <param name="Read">The name the member read before; null to replace whatever is there.</param>
    /// <remarks>
    /// Personal data: the text of a record would write what the member typed, in a log or in the message of a failed
    /// test.
    /// </remarks>
    public sealed record Command(
        UserId Caller,
        WishId Wish,
        WishAttachmentId Attachment,
        string? Name,
        ReadValue<string>? Read = null)
    {
        /// <summary>The name of the type, and nothing of what it holds.</summary>
        /// <returns>The name of the type.</returns>
        public override string ToString() => $"{nameof(RenameWishAttachment)}.{nameof(Command)}";
    }

    #endregion Types
}
