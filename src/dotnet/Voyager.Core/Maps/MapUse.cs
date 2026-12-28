namespace Voyager.Core.Maps;

/// <summary>
/// What the server asks the provider of the maps, each counted apart since each has its own free volume (ADR-0021, decision
/// 6). The numbers are what the storage keeps: never renumber, only add.
/// </summary>
public enum MapUse
{
    /// <summary>A tile of a map or of the satellite image, or whom to name on them.</summary>
    Tile = 1,

    /// <summary>A search of a place.</summary>
    Search = 2,
}
