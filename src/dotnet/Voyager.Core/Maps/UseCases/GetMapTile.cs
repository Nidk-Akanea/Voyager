using Voyager.Core.Shared;

namespace Voyager.Core.Maps.UseCases;

/// <summary>
/// Gives a tile of a map, for the device that shows it.
/// </summary>
/// <param name="provider">The provider of the maps.</param>
/// <param name="volume">Counts the tiles.</param>
public sealed class GetMapTile(IMapProvider provider, MapVolume volume)
{
    #region Public Methods

    /// <summary>Gives the tile.</summary>
    /// <param name="query">Which tile.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// The tile; or why there is none: no such tile or language, <see cref="MapsErrors.NotConfigured"/>,
    /// <see cref="MapsErrors.VolumeUsedUp"/> or <see cref="MapsErrors.ProviderUnavailable"/>.
    /// </returns>
    public async Task<Result<MapTile>> ExecuteAsync(Query query, CancellationToken cancellationToken)
    {
        var address = MapTileAddress.Create(query.Style, query.Zoom, query.Column, query.Row);
        if (address.IsFailure)
        {
            return Result.Failure<MapTile>(address.Error);
        }

        var language = MapLanguage.Check(query.Language);
        if (language.IsFailure)
        {
            return Result.Failure<MapTile>(language.Error);
        }

        var counted = await volume.TakeAsync(MapUse.Tile, cancellationToken);
        return counted.IsFailure
            ? Result.Failure<MapTile>(counted.Error)
            : await provider.GetTileAsync(address.Value, query.Language, cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which tile (<see cref="MapTileAddress"/>).</summary>
    /// <param name="Style">What the map shows.</param>
    /// <param name="Zoom">The zoom.</param>
    /// <param name="Column">The column.</param>
    /// <param name="Row">The row.</param>
    /// <param name="Language">The language of the names.</param>
    public sealed record Query(MapStyle Style, int Zoom, int Column, int Row, string Language)
    {
        /// <summary>The name of the type, and nothing of what it holds: where someone looks is personal data.</summary>
        /// <returns>The name of the type.</returns>
        public override string ToString() => $"{nameof(GetMapTile)}.{nameof(Query)}";
    }

    #endregion Types
}
