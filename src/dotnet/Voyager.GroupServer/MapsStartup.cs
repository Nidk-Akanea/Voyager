using Microsoft.Extensions.Options;

using Voyager.Core.Maps;
using Voyager.Core.Maps.UseCases;
using Voyager.GroupServer.Api;
using Voyager.Maps.Here;

namespace Voyager.GroupServer;

/// <summary>
/// Wires the maps (ADR-0021): their provider, the limits the host sets, the use cases of the core, and the gRPC service that
/// runs them. They need the database, which counts the requests: without one, they are not served.
/// </summary>
internal static class MapsStartup
{
    #region Public Methods

    /// <summary>Registers the maps, when there is a database.</summary>
    /// <param name="services">The services of the server, which hold the count of the requests when there is a database.</param>
    /// <param name="hasDatabase">Whether the server has a database.</param>
    /// <returns>The same services, to chain calls.</returns>
    public static IServiceCollection AddMaps(this IServiceCollection services, bool hasDatabase)
    {
        services.AddOptions<MapsOptions>()
            .BindConfiguration(MapsOptions.SECTION)
            .Validate(
                options => options is { MonthlyTiles: >= 0, MonthlySearches: >= 0 },
                "Voyager:Maps:MonthlyTiles and Voyager:Maps:MonthlySearches must be 0 or more.")
            .ValidateOnStart();
        if (!hasDatabase)
        {
            return services;
        }

        services.AddHereMaps();
        services.AddSingleton(provider =>
        {
            var options = provider.GetRequiredService<IOptions<MapsOptions>>().Value;
            return new MapLimits(options.MonthlyTiles, options.MonthlySearches);
        });
        services.AddScoped<MapVolume>();
        services.AddScoped<GetMap>();
        services.AddScoped<GetMapTile>();
        services.AddScoped<SearchPlaces>();
        return services;
    }

    /// <summary>Serves the maps when there is a database, to signed-in callers only.</summary>
    /// <param name="app">The server.</param>
    /// <param name="hasDatabase">Whether the server has a database.</param>
    /// <returns>The same server, to chain calls.</returns>
    public static WebApplication MapMaps(this WebApplication app, bool hasDatabase)
    {
        if (hasDatabase)
        {
            app.MapGrpcService<MapGrpcService>().RequireAuthorization();
        }

        return app;
    }

    #endregion Public Methods
}
