using Microsoft.Extensions.DependencyInjection;

using Voyager.Core.Maps;

namespace Voyager.Maps.Here;

/// <summary>Registers HERE as the provider of the maps (ADR-0021).</summary>
public static class HereMapsExtensions
{
    #region Public Methods

    /// <summary>Registers the provider. Without a key, it is there and says it is not configured.</summary>
    /// <param name="services">The service collection, which holds the logs.</param>
    /// <returns>The same service collection, for chaining.</returns>
    public static IServiceCollection AddHereMaps(this IServiceCollection services)
    {
        services.AddOptions<HereOptions>().BindConfiguration(HereOptions.SECTION);
        return services.AddSingleton<IMapProvider, HereMapProvider>();
    }

    #endregion Public Methods
}
