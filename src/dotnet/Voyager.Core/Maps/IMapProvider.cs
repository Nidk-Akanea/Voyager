using Voyager.Core.Shared;

namespace Voyager.Core.Maps;

/// <summary>
/// The outside service that gives the maps and finds the places (ADR-0021). It never learns for whom nor for which trip.
/// </summary>
/// <remarks>
/// Each call sends one request, which the use cases count first (<see cref="MapVolume"/>): it is never sent again by
/// itself. When the service does not answer, or refuses, the call says <see cref="MapsErrors.ProviderUnavailable"/>.
/// </remarks>
public interface IMapProvider
{
    /// <summary>Whether the host of the server set it up: without it, nothing else here may be called.</summary>
    bool IsConfigured { get; }

    /// <summary>Its name, shown on the maps.</summary>
    string Name { get; }

    /// <summary>The full address of the page of its terms and of its suppliers.</summary>
    string TermsAddress { get; }

    /// <summary>Gives a tile of a map.</summary>
    /// <param name="address">Which tile.</param>
    /// <param name="language">The language of the names on it, such as <c>fr</c>.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The tile, or why there is none.</returns>
    Task<Result<MapTile>> GetTileAsync(MapTileAddress address, string language, CancellationToken cancellationToken);

    /// <summary>
    /// Whom to name on the maps. The same for everyone, but asked for each device: no answer serves two members (ADR-0021,
    /// decision 8).
    /// </summary>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>
    /// The notices; none when the service does not give them: the map then names it, and leads to its suppliers
    /// (<see cref="TermsAddress"/>).
    /// </returns>
    Task<IReadOnlyList<MapNotice>> ListNoticesAsync(CancellationToken cancellationToken);

    /// <summary>Searches places by their name.</summary>
    /// <param name="text">What the member typed.</param>
    /// <param name="language">The language of the answer, such as <c>fr</c>.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The places, the most likely first, none when nothing is found; or why the search failed.</returns>
    Task<Result<IReadOnlyList<FoundPlace>>> SearchPlacesAsync(
        string text,
        string language,
        CancellationToken cancellationToken);
}
