using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Maps.UseCases;

/// <summary>
/// Opens a map: says whether there is one to show, and whom to name on it.
/// </summary>
/// <param name="provider">The provider of the maps.</param>
/// <param name="volume">Counts the request, as a tile.</param>
/// <param name="clock">The clock of the server, for the year of the copyright.</param>
public sealed class GetMap(IMapProvider provider, MapVolume volume, IClock clock)
{
    #region Public Methods

    /// <summary>Opens the map.</summary>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// What to show with it; or why there is none: <see cref="MapsErrors.NotConfigured"/> or
    /// <see cref="MapsErrors.VolumeUsedUp"/>.
    /// </returns>
    public async Task<Result<MapDescription>> ExecuteAsync(CancellationToken cancellationToken)
    {
        var counted = await volume.TakeAsync(MapUse.Tile, cancellationToken);
        if (counted.IsFailure)
        {
            return Result.Failure<MapDescription>(counted.Error);
        }

        var year = clock.GetCurrentInstant().InUtc().Year;
        var notices = await provider.ListNoticesAsync(cancellationToken);
        return Result.Success(new MapDescription($"© {year} {provider.Name}", provider.TermsAddress, notices));
    }

    #endregion Public Methods
}
