using NodaTime;

using Voyager.Core.Maps;

namespace Voyager.Persistence.Maps;

/// <summary>How many requests of one use were sent to the provider of the maps in a month. No one is named.</summary>
internal sealed class MapUsageRow
{
    #region Properties

    /// <summary>The requests counted.</summary>
    public int Count { get; set; }

    /// <summary>The month, in UTC.</summary>
    public YearMonth Month { get; set; }

    /// <summary>What they were for.</summary>
    public MapUse Use { get; set; }

    #endregion Properties
}
