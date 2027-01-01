using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;
using Voyager.GroupServer.Api;
using Voyager.GroupServer.Authentication;

namespace Voyager.GroupServer;

/// <summary>
/// Wires the account of the caller, and the trips, their travelers and their wishes: the use cases of the core, the
/// groups they ask about, and the gRPC services that run them. All but the account need the database: without one, they
/// are not served.
/// </summary>
internal static class TripsStartup
{
    #region Public Methods

    /// <summary>
    /// Registers the accounts and the groups and, with a database, the use cases of the trips, one per call like the
    /// storage they use.
    /// </summary>
    /// <param name="services">The services of the server, which hold the storage of the trips when there is a database.</param>
    /// <param name="hasDatabase">Whether the server has a database: without its storage, no use case could be made, and
    /// the check of the services at startup would stop the server.</param>
    /// <returns>The same services, to chain calls.</returns>
    public static IServiceCollection AddTrips(this IServiceCollection services, bool hasDatabase)
    {
        services.AddSingleton<DevelopmentAccounts>();
        services.AddSingleton<IGroupMembership>(provider => provider.GetRequiredService<DevelopmentAccounts>());
        if (!hasDatabase)
        {
            return services;
        }

        services.AddScoped<CreateMyProfile>();
        services.AddScoped<DeclareTraveler>();
        services.AddScoped<ListMyTravelers>();
        services.AddScoped<UpdateTraveler>();
        services.AddScoped<DeleteTraveler>();
        services.AddScoped<ListTripsOfTraveler>();
        services.AddScoped<GetTravelerAvatar>();

        services.AddScoped<CreateTrip>();
        services.AddScoped<ListTrips>();
        services.AddScoped<GetTrip>();
        services.AddScoped<RenameTrip>();
        services.AddScoped<ChangeAgreementThreshold>();
        services.AddScoped<ChangeTripAmbience>();
        services.AddScoped<DeleteTrip>();
        services.AddScoped<AddTripPicture>();
        services.AddScoped<ListTripPictures>();
        services.AddScoped<GetTripPicture>();
        services.AddScoped<RemoveTripPicture>();
        services.AddScoped<AddTravelerToTrip>();
        services.AddScoped<RemoveTravelerFromTrip>();

        services.AddScoped<AddWish>();
        services.AddScoped<ListWishes>();
        services.AddScoped<UpdateWish>();
        services.AddScoped<MoveWish>();
        services.AddScoped<AttachWish>();
        services.AddScoped<DetachWish>();
        services.AddScoped<GiveWishPosition>();
        services.AddScoped<RemoveWishPosition>();
        services.AddScoped<ChangeWishNote>();
        services.AddScoped<ChangeWishTiming>();
        services.AddScoped<DeleteWish>();

        services.AddScoped<GetWishBoard>();
        services.AddScoped<ChangeWishStatus>();
        services.AddScoped<GiveWishOpinion>();
        services.AddScoped<WithdrawWishOpinion>();

        services.AddScoped<AskWishQuestion>();
        services.AddScoped<CorrectWishQuestion>();
        services.AddScoped<DeleteWishQuestion>();
        services.AddScoped<AnswerWishQuestion>();
        services.AddScoped<CorrectWishAnswer>();
        services.AddScoped<DeleteWishAnswer>();
        services.AddScoped<CloseWishQuestion>();
        services.AddScoped<ReopenWishQuestion>();

        services.AddScoped<AddWishLink>();
        services.AddScoped<CorrectWishLink>();
        services.AddScoped<RemoveWishLink>();

        services.AddScoped<AddWishImage>();
        services.AddScoped<CaptionWishImage>();
        services.AddScoped<RemoveWishImage>();
        services.AddScoped<GetWishImage>();

        services.AddScoped<AddWishAttachment>();
        services.AddScoped<RenameWishAttachment>();
        services.AddScoped<RemoveWishAttachment>();
        services.AddScoped<GetWishAttachment>();
        services.AddGrpc().AddServiceOptions<WishAttachmentGrpcService>(
            options => options.MaxReceiveMessageSize = WishAttachmentGrpcService.MAXIMUM_REQUEST_BYTES);

        return services;
    }

    /// <summary>
    /// Serves the account, and the travelers, the trips and the wishes when there is a database, to signed-in callers only.
    /// </summary>
    /// <param name="app">The server.</param>
    /// <param name="hasDatabase">Whether the server has a database, which holds the storage of the trips.</param>
    /// <returns>The same server, to chain calls.</returns>
    public static WebApplication MapTrips(this WebApplication app, bool hasDatabase)
    {
        app.MapGrpcService<AccountGrpcService>().RequireAuthorization();
        if (hasDatabase)
        {
            app.MapGrpcService<TravelerGrpcService>().RequireAuthorization();
            app.MapGrpcService<TripGrpcService>().RequireAuthorization();
            app.MapGrpcService<TripPictureGrpcService>().RequireAuthorization();
            app.MapGrpcService<WishGrpcService>().RequireAuthorization();
            app.MapGrpcService<WishBoardGrpcService>().RequireAuthorization();
            app.MapGrpcService<WishQuestionGrpcService>().RequireAuthorization();
            app.MapGrpcService<WishLinkGrpcService>().RequireAuthorization();
            app.MapGrpcService<WishImageGrpcService>().RequireAuthorization();
            app.MapGrpcService<WishAttachmentGrpcService>().RequireAuthorization();
        }

        return app;
    }

    #endregion Public Methods
}
