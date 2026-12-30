using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Attaches a PDF file to a wish: any member of the group of its trip may, and becomes its author. Sent again, with the
/// same identifier and the same content, it works as the first time.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="attachments">Where their attached files are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
/// <param name="clock">The clock of the server.</param>
public sealed class AddWishAttachment(
    IWishRepository wishes,
    IWishAttachmentRepository attachments,
    ITripRepository trips,
    IGroupMembership groups,
    IClock clock)
{
    #region Public Methods

    /// <summary>Attaches the file.</summary>
    /// <param name="command">What the app sent.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, a missing identifier or name, a file that is not a PDF or too
    /// heavy, <see cref="TripsErrors.TooManyAttachments"/>, <see cref="TripsErrors.NoRoomLeft"/> or
    /// <see cref="TripsErrors.IdAlreadyUsed"/>.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(
            wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        var file = WishAttachmentFile.Read(command.Content);
        if (file.IsFailure)
        {
            return Result.Failure<Unit>(file.Error);
        }

        var attachment = WishAttachment.Create(
            command.Id, command.Caller, clock.GetCurrentInstant(), command.FileName, file.Value);
        return attachment.IsFailure
            ? Result.Failure<Unit>(attachment.Error)
            : await attachments.AddAsync(command.Wish, attachment.Value, file.Value, cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>What the app sent.</summary>
    /// <param name="Caller">The member, who becomes the author.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Id">The identifier of the file, created by the caller.</param>
    /// <param name="FileName">The name of the file on the computer of the member.</param>
    /// <param name="Content">The bytes of the file.</param>
    /// <remarks>
    /// Personal data: the text of a record would write the name of the file, in a log or in the message of a failed
    /// test.
    /// </remarks>
    public sealed record Command(
        UserId Caller,
        WishId Wish,
        WishAttachmentId Id,
        string? FileName,
        ReadOnlyMemory<byte> Content)
    {
        /// <summary>The name of the type, and nothing of what it holds.</summary>
        /// <returns>The name of the type.</returns>
        public override string ToString() => $"{nameof(AddWishAttachment)}.{nameof(Command)}";
    }

    #endregion Types
}
