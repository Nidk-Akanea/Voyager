using Google.Protobuf;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The files attached to the wishes (proto/voyager/trips/v1/wish_attachments.proto): each method runs a use case of the
/// core, which checks that the caller is a member of the group of the trip, and turns its refusal into a gRPC status.
/// </summary>
/// <param name="addWishAttachment">Attaches a file.</param>
/// <param name="renameWishAttachment">Changes the name of a file.</param>
/// <param name="removeWishAttachment">Removes a file.</param>
/// <param name="getWishAttachment">Gives the content of a file.</param>
/// <param name="logger">
/// Records the changes, by their identifiers, never a name nor a content: they are personal data.
/// </param>
public sealed partial class WishAttachmentGrpcService(
    AddWishAttachment addWishAttachment,
    RenameWishAttachment renameWishAttachment,
    RemoveWishAttachment removeWishAttachment,
    GetWishAttachment getWishAttachment,
    ILogger<WishAttachmentGrpcService> logger)
    : WishAttachmentService.WishAttachmentServiceBase
{
    #region Fields

    /// <summary>
    /// The heaviest request the server reads here, more than elsewhere (4 MiB): the heaviest file, with room for the
    /// rest of the message and for a file a little too heavy, whose refusal then says why.
    /// </summary>
    public const int MAXIMUM_REQUEST_BYTES = WishAttachmentFile.MAXIMUM_BYTES + (1024 * 1024);

    #endregion Fields

    #region Public Methods

    /// <inheritdoc />
    public override async Task<AddWishAttachmentResponse> AddWishAttachment(
        AddWishAttachmentRequest request,
        ServerCallContext context)
    {
        var command = new AddWishAttachment.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            new WishAttachmentId(TripsMessages.NewId(request.AttachmentId)),
            request.FileName,
            request.Attachment.Memory);
        Refusal.ValueOrThrow(await addWishAttachment.ExecuteAsync(command, context.CancellationToken));
        LogAdded(logger, command.Id.Value, command.Wish.Value, command.Content.Length);
        return new AddWishAttachmentResponse();
    }

    /// <inheritdoc />
    public override async Task<GetWishAttachmentResponse> GetWishAttachment(
        GetWishAttachmentRequest request,
        ServerCallContext context)
    {
        var command = new GetWishAttachment.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Attachment(request.AttachmentId));
        var file = Refusal.ValueOrThrow(await getWishAttachment.ExecuteAsync(command, context.CancellationToken));

        // Without a copy: nothing writes to the bytes the storage gave.
        return new GetWishAttachmentResponse
        {
            Name = file.Name,
            Content = UnsafeByteOperations.UnsafeWrap(file.Content),
        };
    }

    /// <inheritdoc />
    public override async Task<RemoveWishAttachmentResponse> RemoveWishAttachment(
        RemoveWishAttachmentRequest request,
        ServerCallContext context)
    {
        var command = new RemoveWishAttachment.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Attachment(request.AttachmentId),
            request.HasReadName ? new ReadValue<string>(request.ReadName) : null);
        Refusal.ValueOrThrow(await removeWishAttachment.ExecuteAsync(command, context.CancellationToken));
        LogRemoved(logger, command.Attachment.Value, command.Wish.Value);
        return new RemoveWishAttachmentResponse();
    }

    /// <inheritdoc />
    public override async Task<RenameWishAttachmentResponse> RenameWishAttachment(
        RenameWishAttachmentRequest request,
        ServerCallContext context)
    {
        var command = new RenameWishAttachment.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Attachment(request.AttachmentId),
            request.Name,
            request.HasReadName ? new ReadValue<string>(request.ReadName) : null);
        Refusal.ValueOrThrow(await renameWishAttachment.ExecuteAsync(command, context.CancellationToken));
        LogRenamed(logger, command.Attachment.Value, command.Wish.Value);
        return new RenameWishAttachmentResponse();
    }

    #endregion Public Methods

    #region Private Methods

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "Attachment {AttachmentId} added to wish {WishId}, {ByteCount} bytes")]
    private static partial void LogAdded(ILogger logger, Guid attachmentId, Guid wishId, int byteCount);

    [LoggerMessage(Level = LogLevel.Information, Message = "Attachment {AttachmentId} removed from wish {WishId}")]
    private static partial void LogRemoved(ILogger logger, Guid attachmentId, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Attachment {AttachmentId} renamed on wish {WishId}")]
    private static partial void LogRenamed(ILogger logger, Guid attachmentId, Guid wishId);

    #endregion Private Methods
}
