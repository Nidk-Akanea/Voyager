using Google.Protobuf;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The travelers of the caller (proto/voyager/trips/v1/trips.proto): each method runs a use case of the core, which
/// checks what the caller may do, and turns its refusal into a gRPC status.
/// </summary>
/// <param name="createMyProfile">Creates the profile of the caller.</param>
/// <param name="declareTraveler">Declares a traveler.</param>
/// <param name="listMyTravelers">Lists the travelers of the caller.</param>
/// <param name="updateTraveler">Changes a traveler.</param>
/// <param name="deleteTraveler">Deletes a traveler.</param>
/// <param name="listTripsOfTraveler">Lists the trips a traveler is in.</param>
/// <param name="getTravelerAvatar">Gives the avatar of a traveler.</param>
/// <param name="logger">Records the changes, by their identifiers only: what a user types about a traveler is personal
/// data.</param>
public sealed partial class TravelerGrpcService(
    CreateMyProfile createMyProfile,
    DeclareTraveler declareTraveler,
    ListMyTravelers listMyTravelers,
    UpdateTraveler updateTraveler,
    DeleteTraveler deleteTraveler,
    ListTripsOfTraveler listTripsOfTraveler,
    GetTravelerAvatar getTravelerAvatar,
    ILogger<TravelerGrpcService> logger)
    : TravelerService.TravelerServiceBase
{
    #region Private Methods

    // A creation sent again, here and below, is logged again: it answers as the first time.
    [LoggerMessage(Level = LogLevel.Information, Message = "Profile {TravelerId} created")]
    private static partial void LogProfileCreated(ILogger logger, Guid travelerId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Traveler {TravelerId} declared")]
    private static partial void LogTravelerDeclared(ILogger logger, Guid travelerId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Traveler {TravelerId} deleted")]
    private static partial void LogTravelerDeleted(ILogger logger, Guid travelerId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Traveler {TravelerId} updated")]
    private static partial void LogTravelerUpdated(ILogger logger, Guid travelerId);


    #endregion Private Methods

    #region Public Methods

    /// <inheritdoc />
    public override async Task<CreateMyProfileResponse> CreateMyProfile(CreateMyProfileRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new CreateMyProfile.Command(
            caller,
            new TravelerId(TripsMessages.NewId(request.TravelerId)),
            TripsMessages.ToCore(request.Details),
            TripsMessages.NewAvatar(request.HasAvatar, request.Avatar));

        var profile = Refusal.ValueOrThrow(await createMyProfile.ExecuteAsync(command, context.CancellationToken));
        LogProfileCreated(logger, profile.Id.Value);
        return new CreateMyProfileResponse { Traveler = TripsMessages.ToMessage(profile, caller) };
    }

    /// <inheritdoc />
    public override async Task<DeclareTravelerResponse> DeclareTraveler(DeclareTravelerRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new DeclareTraveler.Command(
            caller,
            new TravelerId(TripsMessages.NewId(request.TravelerId)),
            TripsMessages.ToCore(request.Details),
            TripsMessages.NewAvatar(request.HasAvatar, request.Avatar));

        var traveler = Refusal.ValueOrThrow(await declareTraveler.ExecuteAsync(command, context.CancellationToken));
        LogTravelerDeclared(logger, traveler.Id.Value);
        return new DeclareTravelerResponse { Traveler = TripsMessages.ToMessage(traveler, caller) };
    }

    /// <inheritdoc />
    public override async Task<DeleteTravelerResponse> DeleteTraveler(DeleteTravelerRequest request, ServerCallContext context)
    {
        var command = new DeleteTraveler.Command(Caller.Of(context), TripsMessages.Traveler(request.TravelerId));
        Refusal.ValueOrThrow(await deleteTraveler.ExecuteAsync(command, context.CancellationToken));
        LogTravelerDeleted(logger, command.Id.Value);
        return new DeleteTravelerResponse();
    }

    /// <inheritdoc />
    public override async Task<GetTravelerAvatarResponse> GetTravelerAvatar(GetTravelerAvatarRequest request, ServerCallContext context)
    {
        var command = new GetTravelerAvatar.Command(Caller.Of(context), TripsMessages.Traveler(request.TravelerId));
        var avatar = Refusal.ValueOrThrow(await getTravelerAvatar.ExecuteAsync(command, context.CancellationToken));

        return new GetTravelerAvatarResponse
        {
            // The avatar never changes its bytes, and the message only reads them: no copy is needed.
            Content = UnsafeByteOperations.UnsafeWrap(avatar.Content),
            Format = TripsMessages.ToMessage(avatar.Format),
        };
    }

    /// <inheritdoc />
    public override async Task<ListMyTravelersResponse> ListMyTravelers(ListMyTravelersRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var travelers = await listMyTravelers.ExecuteAsync(new ListMyTravelers.Command(caller), context.CancellationToken);

        var response = new ListMyTravelersResponse();
        response.Travelers.AddRange(travelers.Select(traveler => TripsMessages.ToMessage(traveler, caller)));
        return response;
    }

    /// <inheritdoc />
    public override async Task<ListTripsOfTravelerResponse> ListTripsOfTraveler(ListTripsOfTravelerRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new ListTripsOfTraveler.Command(caller, TripsMessages.Traveler(request.TravelerId));
        var trips = Refusal.ValueOrThrow(await listTripsOfTraveler.ExecuteAsync(command, context.CancellationToken));

        var response = new ListTripsOfTravelerResponse();
        response.Trips.AddRange(trips.Select(trip => TripsMessages.ToMessage(trip, caller)));
        return response;
    }

    /// <inheritdoc />
    public override async Task<UpdateTravelerResponse> UpdateTraveler(UpdateTravelerRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var avatar = request.AvatarChangeCase switch
        {
            UpdateTravelerRequest.AvatarChangeOneofCase.NewAvatar => AvatarChange.Replace(request.NewAvatar.Memory),
            UpdateTravelerRequest.AvatarChangeOneofCase.RemoveAvatar when request.RemoveAvatar => AvatarChange.Remove,
            _ => AvatarChange.Keep,
        };
        var command = new UpdateTraveler.Command(
            caller,
            TripsMessages.Traveler(request.TravelerId),
            TripsMessages.ToCore(request.Details),
            avatar);

        var traveler = Refusal.ValueOrThrow(await updateTraveler.ExecuteAsync(command, context.CancellationToken));
        LogTravelerUpdated(logger, traveler.Id.Value);
        return new UpdateTravelerResponse { Traveler = TripsMessages.ToMessage(traveler, caller) };
    }

    #endregion Public Methods
}
