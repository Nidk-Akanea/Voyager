namespace Voyager.GroupServer;

/// <summary>
/// Settings of the maps, read from the "Voyager:Maps" configuration section (environment variables such as
/// <c>Voyager__Maps__MonthlyTiles</c>).
/// </summary>
public sealed class MapsOptions
{
    #region Fields

    /// <summary>The configuration section holding these settings.</summary>
    public const string SECTION = "Voyager:Maps";

    #endregion Fields

    #region Properties

    /// <summary>
    /// The most searches of a place sent to the provider in a month, for all the groups; 0 for none. By default a little under
    /// the free volume of HERE, 5,000 (ADR-0021, decision 6).
    /// </summary>
    public int MonthlySearches { get; set; } = 4_500;

    /// <summary>
    /// The most tiles asked from the provider in a month, for all the groups; 0 for none. By default a little under the free
    /// volume of HERE, 30,000 (ADR-0021, decision 6).
    /// </summary>
    public int MonthlyTiles { get; set; } = 28_000;

    #endregion Properties
}
