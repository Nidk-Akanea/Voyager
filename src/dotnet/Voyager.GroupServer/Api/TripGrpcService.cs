using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

using CoreBackdrop = Voyager.Core.Trips.Backdrop;
using WireBackdrop = Voyager.Contracts.Trips.V1.Backdrop;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The trips of the caller's groups (proto/voyager/trips/v1/trips.proto): each method runs a use case of the core, which
/// checks that the caller is a member of the group of the trip, and turns its refusal into a gRPC status.
/// </summary>
/// <param name="createTrip">Creates a trip.</param>
/// <param name="listTrips">Lists the trips of a group.</param>
/// <param name="getTrip">Gives a trip with its travelers.</param>
/// <param name="renameTrip">Renames a trip.</param>
/// <param name="changeAgreementThreshold">Changes the threshold of agreement of a trip.</param>
/// <param name="changeTripAmbience">Changes the ambience of a trip.</param>
/// <param name="deleteTrip">Deletes a trip.</param>
/// <param name="addTravelerToTrip">Adds a traveler to a trip.</param>
/// <param name="removeTravelerFromTrip">Takes a traveler out of a trip.</param>
/// <param name="logger">Records the changes, by their identifiers only: a name is personal data.</param>
public sealed partial class TripGrpcService(
    CreateTrip createTrip,
    ListTrips listTrips,
    GetTrip getTrip,
    RenameTrip renameTrip,
    ChangeAgreementThreshold changeAgreementThreshold,
    ChangeTripAmbience changeTripAmbience,
    DeleteTrip deleteTrip,
    AddTravelerToTrip addTravelerToTrip,
    RemoveTravelerFromTrip removeTravelerFromTrip,
    ILogger<TripGrpcService> logger)
    : TripService.TripServiceBase
{
    #region Private Methods

    [LoggerMessage(Level = LogLevel.Information, Message = "Agreement threshold of trip {TripId} changed to {Threshold}")]
    private static partial void LogAgreementThresholdChanged(ILogger logger, Guid tripId, int threshold);

    [LoggerMessage(Level = LogLevel.Information, Message = "Ambience of trip {TripId} changed to {Backdrop} at {Presence} %")]
    private static partial void LogAmbienceChanged(ILogger logger, Guid tripId, CoreBackdrop backdrop, int presence);

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "Ambience of trip {TripId} changed to picture {PictureId} at {Presence} %")]
    private static partial void LogAmbienceChangedToPicture(ILogger logger, Guid tripId, Guid pictureId, int presence);

    // A creation sent again is logged again: it answers as the first time.
    [LoggerMessage(Level = LogLevel.Information, Message = "Trip {TripId} created in group {GroupId}")]
    private static partial void LogTripCreated(ILogger logger, Guid tripId, Guid groupId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Trip {TripId} deleted")]
    private static partial void LogTripDeleted(ILogger logger, Guid tripId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Trip {TripId} renamed")]
    private static partial void LogTripRenamed(ILogger logger, Guid tripId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Traveler {TravelerId} added to trip {TripId}")]
    private static partial void LogTravelerAdded(ILogger logger, Guid travelerId, Guid tripId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Traveler {TravelerId} removed from trip {TripId}")]
    private static partial void LogTravelerRemoved(ILogger logger, Guid travelerId, Guid tripId);


    #endregion Private Methods

    #region Public Methods

    /// <inheritdoc />
    public override async Task<AddTravelerToTripResponse> AddTravelerToTrip(AddTravelerToTripRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new AddTravelerToTrip.Command(caller, TripsMessages.Trip(request.TripId), TripsMessages.Traveler(request.TravelerId));
        var trip = Refusal.ValueOrThrow(await addTravelerToTrip.ExecuteAsync(command, context.CancellationToken));
        LogTravelerAdded(logger, command.Traveler.Value, trip.Id.Value);
        return new AddTravelerToTripResponse { Trip = TripsMessages.ToMessage(trip, caller) };
    }

    /// <inheritdoc />
    public override async Task<ChangeAgreementThresholdResponse> ChangeAgreementThreshold(
        ChangeAgreementThresholdRequest request,
        ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new ChangeAgreementThreshold.Command(
            caller, TripsMessages.Trip(request.TripId), request.AgreementThreshold);
        var trip = Refusal.ValueOrThrow(
            await changeAgreementThreshold.ExecuteAsync(command, context.CancellationToken));
        LogAgreementThresholdChanged(logger, trip.Id.Value, command.Threshold);
        return new ChangeAgreementThresholdResponse { Trip = TripsMessages.ToMessage(trip, caller) };
    }

    /// <inheritdoc />
    public override async Task<ChangeTripAmbienceResponse> ChangeTripAmbience(
        ChangeTripAmbienceRequest request,
        ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new ChangeTripAmbience.Command(
            caller,
            TripsMessages.Trip(request.TripId),
            string.IsNullOrEmpty(request.Ambience?.PictureId) ? null : TripsMessages.Picture(request.Ambience.PictureId),
            TripsMessages.ToCore(request.Ambience?.Backdrop ?? WireBackdrop.Unspecified),
            request.Ambience?.Presence ?? 0);
        var trip = Refusal.ValueOrThrow(await changeTripAmbience.ExecuteAsync(command, context.CancellationToken));
        if (command.Picture is { } picture)
        {
            LogAmbienceChangedToPicture(logger, trip.Id.Value, picture.Value, command.Presence);
        }
        else
        {
            LogAmbienceChanged(logger, trip.Id.Value, command.Backdrop, command.Presence);
        }

        return new ChangeTripAmbienceResponse { Trip = TripsMessages.ToMessage(trip, caller) };
    }

    /// <inheritdoc />
    public override async Task<CreateTripResponse> CreateTrip(CreateTripRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new CreateTrip.Command(
            caller,
            new TripId(TripsMessages.NewId(request.TripId)),
            TripsMessages.Group(request.GroupId),
            request.Name,
            request.Backdrop == WireBackdrop.Unspecified ? null : TripsMessages.ToCore(request.Backdrop));

        var trip = Refusal.ValueOrThrow(await createTrip.ExecuteAsync(command, context.CancellationToken));
        LogTripCreated(logger, trip.Id.Value, trip.GroupId.Value);
        return new CreateTripResponse { Trip = TripsMessages.ToMessage(trip, caller) };
    }

    /// <inheritdoc />
    public override async Task<DeleteTripResponse> DeleteTrip(DeleteTripRequest request, ServerCallContext context)
    {
        var command = new DeleteTrip.Command(Caller.Of(context), TripsMessages.Trip(request.TripId));
        Refusal.ValueOrThrow(await deleteTrip.ExecuteAsync(command, context.CancellationToken));
        LogTripDeleted(logger, command.Id.Value);
        return new DeleteTripResponse();
    }

    /// <inheritdoc />
    public override async Task<GetTripResponse> GetTrip(GetTripRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var view = Refusal.ValueOrThrow(await getTrip.ExecuteAsync(new GetTrip.Command(caller, TripsMessages.Trip(request.TripId)), context.CancellationToken));

        var response = new GetTripResponse { Trip = TripsMessages.ToMessage(view.Trip, caller) };
        response.Travelers.AddRange(view.Travelers.Select(traveler => TripsMessages.ToMessage(traveler, caller)));
        return response;
    }

    /// <inheritdoc />
    public override async Task<ListTripsResponse> ListTrips(ListTripsRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new ListTrips.Command(caller, TripsMessages.Group(request.GroupId));
        var view = Refusal.ValueOrThrow(await listTrips.ExecuteAsync(command, context.CancellationToken));

        var response = new ListTripsResponse();
        response.Trips.AddRange(view.Trips.Select(trip => TripsMessages.ToMessage(trip, caller)));
        response.Travelers.AddRange(view.Travelers.Select(TripsMessages.ToSummary));
        foreach (var (trip, count) in view.AwaitedOpinions)
        {
            response.AwaitedOpinions.Add(TripsMessages.ToText(trip.Value), count);
        }

        return response;
    }

    /// <inheritdoc />
    public override async Task<RemoveTravelerFromTripResponse> RemoveTravelerFromTrip(
        RemoveTravelerFromTripRequest request,
        ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new RemoveTravelerFromTrip.Command(caller, TripsMessages.Trip(request.TripId), TripsMessages.Traveler(request.TravelerId));
        var trip = Refusal.ValueOrThrow(await removeTravelerFromTrip.ExecuteAsync(command, context.CancellationToken));
        LogTravelerRemoved(logger, command.Traveler.Value, trip.Id.Value);
        return new RemoveTravelerFromTripResponse { Trip = TripsMessages.ToMessage(trip, caller) };
    }

    /// <inheritdoc />
    public override async Task<RenameTripResponse> RenameTrip(RenameTripRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new RenameTrip.Command(caller, TripsMessages.Trip(request.TripId), request.Name);
        var trip = Refusal.ValueOrThrow(await renameTrip.ExecuteAsync(command, context.CancellationToken));
        LogTripRenamed(logger, trip.Id.Value);
        return new RenameTripResponse { Trip = TripsMessages.ToMessage(trip, caller) };
    }

    #endregion Public Methods
}
