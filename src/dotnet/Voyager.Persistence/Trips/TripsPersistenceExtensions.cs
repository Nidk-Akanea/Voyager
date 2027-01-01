using Microsoft.Extensions.DependencyInjection;

using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// Registers the repositories of the trips, the travelers and the wishes.
/// </summary>
public static class TripsPersistenceExtensions
{
    #region Public Methods

    /// <summary>
    /// Registers the repositories of the trips, the travelers and the wishes, one per request like the database they use.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <returns>The same service collection, for chaining.</returns>
    public static IServiceCollection AddTripsRepositories(this IServiceCollection services)
    {
        services.AddScoped<ITravelerRepository, TravelerRepository>();
        services.AddScoped<ITripRepository, TripRepository>();
        services.AddScoped<ITripPictureRepository, TripPictureRepository>();
        services.AddScoped<IWishRepository, WishRepository>();
        services.AddScoped<IWishBoardRepository, WishBoardRepository>();
        services.AddScoped<IWishAttachmentRepository, WishAttachmentRepository>();
        services.AddScoped<IWishImageRepository, WishImageRepository>();
        services.AddScoped<IWishLinkRepository, WishLinkRepository>();
        services.AddScoped<IWishQuestionRepository, WishQuestionRepository>();
        return services;
    }

    #endregion Public Methods
}
