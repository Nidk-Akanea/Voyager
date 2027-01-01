using Google.Protobuf;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The images of the wishes (proto/voyager/trips/v1/wish_images.proto): each method runs a use case of the core, which checks
/// that the caller is a member of the group of the trip, and turns its refusal into a gRPC status.
/// </summary>
/// <param name="addWishImage">Adds an image.</param>
/// <param name="captionWishImage">Changes the caption of an image.</param>
/// <param name="removeWishImage">Removes an image.</param>
/// <param name="getWishImage">Gives a file of an image.</param>
/// <param name="logger">
/// Records the changes, by their identifiers, never a caption nor a content: they are personal data.
/// </param>
public sealed partial class WishImageGrpcService(
    AddWishImage addWishImage,
    CaptionWishImage captionWishImage,
    RemoveWishImage removeWishImage,
    GetWishImage getWishImage,
    ILogger<WishImageGrpcService> logger)
    : WishImageService.WishImageServiceBase
{
    #region Public Methods

    /// <inheritdoc />
    public override async Task<AddWishImageResponse> AddWishImage(AddWishImageRequest request, ServerCallContext context)
    {
        var command = new AddWishImage.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            new WishImageId(TripsMessages.NewId(request.ImageId)),
            request.Image.Memory,
            request.Thumbnail.Memory);
        Refusal.ValueOrThrow(await addWishImage.ExecuteAsync(command, context.CancellationToken));
        LogAdded(logger, command.Id.Value, command.Wish.Value, command.Image.Length + command.Thumbnail.Length);
        return new AddWishImageResponse();
    }

    /// <inheritdoc />
    public override async Task<CaptionWishImageResponse> CaptionWishImage(
        CaptionWishImageRequest request,
        ServerCallContext context)
    {
        var command = new CaptionWishImage.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Image(request.ImageId),
            request.Caption,
            TripsMessages.ReadCaption(request.HasReadCaption, request.ReadCaption));
        Refusal.ValueOrThrow(await captionWishImage.ExecuteAsync(command, context.CancellationToken));
        LogCaptioned(logger, command.Image.Value, command.Wish.Value);
        return new CaptionWishImageResponse();
    }

    /// <inheritdoc />
    public override async Task<GetWishImageResponse> GetWishImage(GetWishImageRequest request, ServerCallContext context)
    {
        var command = new GetWishImage.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Image(request.ImageId),
            TripsMessages.ToCore(request.Size));
        var content = Refusal.ValueOrThrow(await getWishImage.ExecuteAsync(command, context.CancellationToken));

        // Without a copy: nothing writes to the bytes the storage gave.
        return new GetWishImageResponse { Content = UnsafeByteOperations.UnsafeWrap(content) };
    }

    /// <inheritdoc />
    public override async Task<RemoveWishImageResponse> RemoveWishImage(
        RemoveWishImageRequest request,
        ServerCallContext context)
    {
        var command = new RemoveWishImage.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Image(request.ImageId),
            TripsMessages.ReadCaption(request.HasReadCaption, request.ReadCaption));
        Refusal.ValueOrThrow(await removeWishImage.ExecuteAsync(command, context.CancellationToken));
        LogRemoved(logger, command.Image.Value, command.Wish.Value);
        return new RemoveWishImageResponse();
    }

    #endregion Public Methods

    #region Private Methods

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "Image {ImageId} added to wish {WishId}, {ByteCount} bytes with its thumbnail")]
    private static partial void LogAdded(ILogger logger, Guid imageId, Guid wishId, int byteCount);

    [LoggerMessage(Level = LogLevel.Information, Message = "Caption of image {ImageId} changed on wish {WishId}")]
    private static partial void LogCaptioned(ILogger logger, Guid imageId, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Image {ImageId} removed from wish {WishId}")]
    private static partial void LogRemoved(ILogger logger, Guid imageId, Guid wishId);

    #endregion Private Methods
}
