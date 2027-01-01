using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Shared;
using Voyager.Core.Trips.UseCases;
using Voyager.GroupServer.Authentication;

using CoreWish = Voyager.Core.Trips.Wish;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The wishes of the trips of the caller's groups (proto/voyager/trips/v1/wishes.proto): each method runs a use case of
/// the core, which checks that the caller is a member of the group of the trip, and turns its refusal into a gRPC status.
/// </summary>
/// <param name="addWish">Notes a wish.</param>
/// <param name="listWishes">Lists the wishes of a trip.</param>
/// <param name="updateWish">Changes the text and the type of a wish.</param>
/// <param name="moveWish">Moves a wish in its list.</param>
/// <param name="attachWish">Attaches a wish to a destination.</param>
/// <param name="detachWish">Detaches a wish from its destination.</param>
/// <param name="giveWishPosition">Gives a wish its position.</param>
/// <param name="removeWishPosition">Removes the position of a wish.</param>
/// <param name="changeWishNote">Changes the note of a wish.</param>
/// <param name="changeWishTiming">Changes the period and the duration of a wish.</param>
/// <param name="deleteWish">Deletes a wish.</param>
/// <param name="accounts">The accounts the server knows, for the names of the authors and of the members who gave an
/// opinion.</param>
/// <param name="logger">
/// Records the changes, by their identifiers only: the texts, the position and the period of a wish may be personal
/// data.
/// </param>
public sealed partial class WishGrpcService(
    AddWish addWish,
    ListWishes listWishes,
    UpdateWish updateWish,
    MoveWish moveWish,
    AttachWish attachWish,
    DetachWish detachWish,
    GiveWishPosition giveWishPosition,
    RemoveWishPosition removeWishPosition,
    ChangeWishNote changeWishNote,
    ChangeWishTiming changeWishTiming,
    DeleteWish deleteWish,
    DevelopmentAccounts accounts,
    ILogger<WishGrpcService> logger)
    : WishService.WishServiceBase
{
    #region Public Methods

    /// <inheritdoc />
    public override async Task<AddWishResponse> AddWish(AddWishRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new AddWish.Command(
            caller,
            new(TripsMessages.NewId(request.WishId)),
            TripsMessages.Trip(request.TripId),
            TripsMessages.ToCore(request.Details));

        var wish = Refusal.ValueOrThrow(await addWish.ExecuteAsync(command, context.CancellationToken));
        LogWishAdded(logger, wish.Id.Value, wish.TripId.Value);
        return new AddWishResponse { Wish = ToMessage(wish, caller) };
    }

    /// <inheritdoc />
    public override async Task<AttachWishResponse> AttachWish(AttachWishRequest request, ServerCallContext context)
    {
        var command = new AttachWish.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Destination(request.DestinationId));

        Refusal.ValueOrThrow(await attachWish.ExecuteAsync(command, context.CancellationToken));
        LogWishAttached(logger, command.Id.Value, command.Destination.Value);
        return new AttachWishResponse();
    }

    /// <inheritdoc />
    public override async Task<ChangeWishNoteResponse> ChangeWishNote(ChangeWishNoteRequest request, ServerCallContext context)
    {
        var command = new ChangeWishNote.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            FormattedTextMessages.ToCore(request.Note),
            request.ReadVersion);
        Refusal.ValueOrThrow(await changeWishNote.ExecuteAsync(command, context.CancellationToken));
        LogNoteChanged(logger, command.Wish.Value);
        return new ChangeWishNoteResponse();
    }

    /// <inheritdoc />
    public override async Task<ChangeWishTimingResponse> ChangeWishTiming(
        ChangeWishTimingRequest request,
        ServerCallContext context)
    {
        var command = new ChangeWishTiming.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.ToCore(request.Period, request.Duration),
            TripsMessages.ReadTiming(request.Read));
        Refusal.ValueOrThrow(await changeWishTiming.ExecuteAsync(command, context.CancellationToken));
        LogTimingChanged(logger, command.Wish.Value);
        return new ChangeWishTimingResponse();
    }

    /// <inheritdoc />
    public override async Task<DeleteWishResponse> DeleteWish(DeleteWishRequest request, ServerCallContext context)
    {
        var command = new DeleteWish.Command(Caller.Of(context), TripsMessages.Wish(request.WishId));
        Refusal.ValueOrThrow(await deleteWish.ExecuteAsync(command, context.CancellationToken));
        LogWishDeleted(logger, command.Id.Value);
        return new DeleteWishResponse();
    }

    /// <inheritdoc />
    public override async Task<DetachWishResponse> DetachWish(DetachWishRequest request, ServerCallContext context)
    {
        var command = new DetachWish.Command(Caller.Of(context), TripsMessages.Wish(request.WishId));
        Refusal.ValueOrThrow(await detachWish.ExecuteAsync(command, context.CancellationToken));
        LogWishDetached(logger, command.Id.Value);
        return new DetachWishResponse();
    }

    /// <inheritdoc />
    public override async Task<GiveWishPositionResponse> GiveWishPosition(
        GiveWishPositionRequest request,
        ServerCallContext context)
    {
        var command = new GiveWishPosition.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            request.Coordinates,
            TripsMessages.ReadPosition(request.HasReadCoordinates, request.ReadCoordinates));
        Refusal.ValueOrThrow(await giveWishPosition.ExecuteAsync(command, context.CancellationToken));
        LogPositionGiven(logger, command.Wish.Value);
        return new GiveWishPositionResponse();
    }

    /// <inheritdoc />
    public override async Task<ListWishesResponse> ListWishes(ListWishesRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new ListWishes.Command(caller, TripsMessages.Trip(request.TripId));
        var wishes = Refusal.ValueOrThrow(await listWishes.ExecuteAsync(command, context.CancellationToken));

        var response = new ListWishesResponse();
        response.Wishes.AddRange(wishes.Select(wish => ToMessage(wish, caller)));
        return response;
    }

    /// <inheritdoc />
    public override async Task<MoveWishResponse> MoveWish(MoveWishRequest request, ServerCallContext context)
    {
        var command = new MoveWish.Command(Caller.Of(context), TripsMessages.Wish(request.WishId), request.Position);
        Refusal.ValueOrThrow(await moveWish.ExecuteAsync(command, context.CancellationToken));
        LogWishMoved(logger, command.Id.Value);
        return new MoveWishResponse();
    }

    /// <inheritdoc />
    public override async Task<RemoveWishPositionResponse> RemoveWishPosition(
        RemoveWishPositionRequest request,
        ServerCallContext context)
    {
        var command = new RemoveWishPosition.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.ReadPosition(request.HasReadCoordinates, request.ReadCoordinates));
        Refusal.ValueOrThrow(await removeWishPosition.ExecuteAsync(command, context.CancellationToken));
        LogPositionRemoved(logger, command.Wish.Value);
        return new RemoveWishPositionResponse();
    }

    /// <inheritdoc />
    public override async Task<UpdateWishResponse> UpdateWish(UpdateWishRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new UpdateWish.Command(
            caller,
            TripsMessages.Wish(request.WishId),
            TripsMessages.ToCore(request.Details),
            TripsMessages.ReadDetails(request.ReadDetails));
        var wish = Refusal.ValueOrThrow(await updateWish.ExecuteAsync(command, context.CancellationToken));
        LogWishChanged(logger, wish.Id.Value);
        return new UpdateWishResponse { Wish = ToMessage(wish, caller) };
    }

    #endregion Public Methods

    #region Private Methods

    [LoggerMessage(Level = LogLevel.Information, Message = "Position given to wish {WishId}")]
    private static partial void LogPositionGiven(ILogger logger, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Position removed from wish {WishId}")]
    private static partial void LogPositionRemoved(ILogger logger, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Note of wish {WishId} changed")]
    private static partial void LogNoteChanged(ILogger logger, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Period and duration of wish {WishId} changed")]
    private static partial void LogTimingChanged(ILogger logger, Guid wishId);

    // A creation sent again is logged again: it answers as the first time.
    [LoggerMessage(Level = LogLevel.Information, Message = "Wish {WishId} added to trip {TripId}")]
    private static partial void LogWishAdded(ILogger logger, Guid wishId, Guid tripId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Wish {WishId} attached to destination {DestinationId}")]
    private static partial void LogWishAttached(ILogger logger, Guid wishId, Guid destinationId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Wish {WishId} changed")]
    private static partial void LogWishChanged(ILogger logger, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Wish {WishId} deleted")]
    private static partial void LogWishDeleted(ILogger logger, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Wish {WishId} detached from its destination")]
    private static partial void LogWishDetached(ILogger logger, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Wish {WishId} moved in its list")]
    private static partial void LogWishMoved(ILogger logger, Guid wishId);

    private Wish ToMessage(CoreWish wish, UserId caller) => TripsMessages.ToMessage(wish, caller, accounts.DisplayNameOf);

    #endregion Private Methods
}
