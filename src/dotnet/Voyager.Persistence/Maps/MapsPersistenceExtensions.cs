using Microsoft.Extensions.DependencyInjection;

using Voyager.Core.Maps;

namespace Voyager.Persistence.Maps;

/// <summary>Registers the count of the requests of the maps.</summary>
public static class MapsPersistenceExtensions
{
    #region Public Methods

    /// <summary>Registers the count, one per request like the database it uses.</summary>
    /// <param name="services">The service collection.</param>
    /// <returns>The same service collection, for chaining.</returns>
    public static IServiceCollection AddMapUsage(this IServiceCollection services) =>
        services.AddScoped<IMapUsage, MapUsage>();

    #endregion Public Methods
}
