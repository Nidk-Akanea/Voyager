using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Removes a file attached to a wish: any member of the group of its trip may, whoever added it. Its content goes with
/// it, for good.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="attachments">Where their attached files are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class RemoveWishAttachment(
    IWishRepository wishes,
    IWishAttachmentRepository attachments,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Removes the file.</summary>
    /// <param name="command">Which file.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, <see cref="TripsErrors.AttachmentNotFound"/> when it is already
    /// gone, or <see cref="TripsErrors.AttachmentNameChanged"/> when another member changed it since.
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
            command.Wish, present => present.Remove(command.Attachment, command.Read), cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which file to remove.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Attachment">The file.</param>
    /// <param name="Read">The name the member read before; null to remove it whatever it is now.</param>
    public sealed record Command(UserId Caller, WishId Wish, WishAttachmentId Attachment, ReadValue<string>? Read = null);

    #endregion Types
}
