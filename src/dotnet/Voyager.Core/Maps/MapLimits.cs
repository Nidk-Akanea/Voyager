namespace Voyager.Core.Maps;

/// <summary>
/// The most requests the server sends the provider of the maps in a month, for all its groups. The host of the server sets
/// them, under the volume that is free (ADR-0021, decision 6).
/// </summary>
/// <param name="MonthlyTiles">The most tiles.</param>
/// <param name="MonthlySearches">The most searches of a place.</param>
public sealed record MapLimits(int MonthlyTiles, int MonthlySearches)
{
    /// <summary>The limit of a use.</summary>
    /// <param name="use">The use.</param>
    /// <returns>The most requests in a month.</returns>
    public int Of(MapUse use) => use switch
    {
        MapUse.Tile => MonthlyTiles,
        MapUse.Search => MonthlySearches,
        _ => throw new ArgumentOutOfRangeException(nameof(use), use, "A use of the maps has no limit."),
    };
}
