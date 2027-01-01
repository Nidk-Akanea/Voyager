using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The links of the wishes (proto/voyager/trips/v1/wish_links.proto): each method runs a use case of the core, which checks
/// that the caller is a member of the group of the trip, and turns its refusal into a gRPC status.
/// </summary>
/// <param name="addWishLink">Adds a link.</param>
/// <param name="correctWishLink">Corrects a link.</param>
/// <param name="removeWishLink">Removes a link.</param>
/// <param name="logger">
/// Records the changes, by their identifiers, never an address nor a name: they are personal data.
/// </param>
public sealed partial class WishLinkGrpcService(
    AddWishLink addWishLink,
    CorrectWishLink correctWishLink,
    RemoveWishLink removeWishLink,
    ILogger<WishLinkGrpcService> logger)
    : WishLinkService.WishLinkServiceBase
{
    #region Public Methods

    /// <inheritdoc />
    public override async Task<AddWishLinkResponse> AddWishLink(AddWishLinkRequest request, ServerCallContext context)
    {
        var command = new AddWishLink.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            new WishLinkId(TripsMessages.NewId(request.LinkId)),
            request.Address,
            request.Name);
        Refusal.ValueOrThrow(await addWishLink.ExecuteAsync(command, context.CancellationToken));
        LogAdded(logger, command.Id.Value, command.Wish.Value);
        return new AddWishLinkResponse();
    }

    /// <inheritdoc />
    public override async Task<CorrectWishLinkResponse> CorrectWishLink(
        CorrectWishLinkRequest request,
        ServerCallContext context)
    {
        var command = new CorrectWishLink.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Link(request.LinkId),
            request.Address,
            request.Name,
            TripsMessages.ReadLink(request.Read));
        Refusal.ValueOrThrow(await correctWishLink.ExecuteAsync(command, context.CancellationToken));
        LogCorrected(logger, command.Link.Value, command.Wish.Value);
        return new CorrectWishLinkResponse();
    }

    /// <inheritdoc />
    public override async Task<RemoveWishLinkResponse> RemoveWishLink(
        RemoveWishLinkRequest request,
        ServerCallContext context)
    {
        var command = new RemoveWishLink.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Link(request.LinkId),
            TripsMessages.ReadLink(request.Read));
        Refusal.ValueOrThrow(await removeWishLink.ExecuteAsync(command, context.CancellationToken));
        LogRemoved(logger, command.Link.Value, command.Wish.Value);
        return new RemoveWishLinkResponse();
    }

    #endregion Public Methods

    #region Private Methods

    [LoggerMessage(Level = LogLevel.Information, Message = "Link {LinkId} added to wish {WishId}")]
    private static partial void LogAdded(ILogger logger, Guid linkId, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Link {LinkId} corrected on wish {WishId}")]
    private static partial void LogCorrected(ILogger logger, Guid linkId, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Link {LinkId} removed from wish {WishId}")]
    private static partial void LogRemoved(ILogger logger, Guid linkId, Guid wishId);

    #endregion Private Methods
}
