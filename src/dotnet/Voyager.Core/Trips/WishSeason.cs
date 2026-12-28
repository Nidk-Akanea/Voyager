namespace Voyager.Core.Trips;

/// <summary>
/// A season, as a member says it. No month comes from it: summer is not the same north and south of the equator. The
/// numbers are what the storage keeps: never renumber, only add.
/// </summary>
public enum WishSeason
{
    /// <summary>Spring.</summary>
    Spring = 1,

    /// <summary>Summer.</summary>
    Summer = 2,

    /// <summary>Autumn.</summary>
    Autumn = 3,

    /// <summary>Winter.</summary>
    Winter = 4,
}
