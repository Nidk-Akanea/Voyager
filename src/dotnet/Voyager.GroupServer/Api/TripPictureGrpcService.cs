using Google.Protobuf;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The pictures of the trips over gRPC (proto/voyager/trips/v1/trip_pictures.proto). The use cases decide; here, messages are
/// read and written.
/// </summary>
/// <param name="addTripPicture">Adds a picture.</param>
/// <param name="listTripPictures">Lists the pictures of a trip.</param>
/// <param name="getTripPicture">Gives the content of a picture.</param>
/// <param name="removeTripPicture">Removes a picture.</param>
/// <param name="logger">Says what was done, with identifiers only.</param>
public sealed partial class TripPictureGrpcService(
    AddTripPicture addTripPicture,
    ListTripPictures listTripPictures,
    GetTripPicture getTripPicture,
    RemoveTripPicture removeTripPicture,
    ILogger<TripPictureGrpcService> logger)
    : TripPictureService.TripPictureServiceBase
{
    #region Public Methods

    /// <inheritdoc />
    public override async Task<AddTripPictureResponse> AddTripPicture(
        AddTripPictureRequest request,
        ServerCallContext context)
    {
        var command = new AddTripPicture.Command(
            Caller.Of(context),
            TripsMessages.Trip(request.TripId),
            new TripPictureId(TripsMessages.NewId(request.PictureId)),
            request.Image.Memory,
            request.Thumbnail.Memory);
        Refusal.ValueOrThrow(await addTripPicture.ExecuteAsync(command, context.CancellationToken));
        LogAdded(logger, command.Id.Value, command.Trip.Value, command.Image.Length + command.Thumbnail.Length);
        return new AddTripPictureResponse();
    }

    /// <inheritdoc />
    public override async Task<GetTripPictureResponse> GetTripPicture(
        GetTripPictureRequest request,
        ServerCallContext context)
    {
        var command = new GetTripPicture.Command(
            Caller.Of(context),
            TripsMessages.Trip(request.TripId),
            TripsMessages.Picture(request.PictureId),
            TripsMessages.ToCore(request.Size));
        var content = Refusal.ValueOrThrow(await getTripPicture.ExecuteAsync(command, context.CancellationToken));

        // Without a copy: nothing writes to the bytes the storage gave.
        return new GetTripPictureResponse { Content = UnsafeByteOperations.UnsafeWrap(content) };
    }

    /// <inheritdoc />
    public override async Task<ListTripPicturesResponse> ListTripPictures(
        ListTripPicturesRequest request,
        ServerCallContext context)
    {
        var command = new ListTripPictures.Command(Caller.Of(context), TripsMessages.Trip(request.TripId));
        var view = Refusal.ValueOrThrow(await listTripPictures.ExecuteAsync(command, context.CancellationToken));

        var response = new ListTripPicturesResponse { FileVolume = TripsMessages.ToMessage(view.FileVolume) };
        response.Pictures.AddRange(view.Pictures.All.Select(TripsMessages.ToMessage));
        return response;
    }

    /// <inheritdoc />
    public override async Task<RemoveTripPictureResponse> RemoveTripPicture(
        RemoveTripPictureRequest request,
        ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new RemoveTripPicture.Command(
            caller, TripsMessages.Trip(request.TripId), TripsMessages.Picture(request.PictureId));
        var trip = Refusal.ValueOrThrow(await removeTripPicture.ExecuteAsync(command, context.CancellationToken));
        LogRemoved(logger, command.Picture.Value, command.Trip.Value);
        return new RemoveTripPictureResponse { Trip = TripsMessages.ToMessage(trip, caller) };
    }

    #endregion Public Methods

    #region Private Methods

    // An addition sent again is logged again: it answers as the first time.
    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "Picture {PictureId} added to trip {TripId}, {ByteCount} bytes with its thumbnail")]
    private static partial void LogAdded(ILogger logger, Guid pictureId, Guid tripId, int byteCount);

    [LoggerMessage(Level = LogLevel.Information, Message = "Picture {PictureId} removed from trip {TripId}")]
    private static partial void LogRemoved(ILogger logger, Guid pictureId, Guid tripId);

    #endregion Private Methods
}
