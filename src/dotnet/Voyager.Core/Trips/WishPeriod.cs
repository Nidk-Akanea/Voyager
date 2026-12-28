namespace Voyager.Core.Trips;

/// <summary>
/// When to leave, in general: a year, a season or a month, the last two with or without a year. Never a precise date.
/// Checked with the rest of the <see cref="WishTiming"/>.
/// </summary>
/// <param name="Year">The year; null for any year.</param>
/// <param name="Season">The season; null for none.</param>
/// <param name="Month">The month, from 1 to 12; null for none, and always null with a season.</param>
/// <remarks>Says when members may be away: the text of a record would write it in a log.</remarks>
public sealed record WishPeriod(int? Year, WishSeason? Season, int? Month)
{
    #region Fields

    /// <summary>The first year of a period.</summary>
    public const int MINIMUM_YEAR = 2000;

    /// <summary>The last year of a period.</summary>
    public const int MAXIMUM_YEAR = 2100;

    #endregion Fields

    #region Public Methods

    /// <summary>The name of the type, and nothing of what it holds.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(WishPeriod);

    #endregion Public Methods
}
