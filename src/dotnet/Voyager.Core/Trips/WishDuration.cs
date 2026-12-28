namespace Voyager.Core.Trips;

/// <summary>
/// For how long to leave, in general. Checked with the rest of the <see cref="WishTiming"/>.
/// </summary>
/// <param name="Kind">How it is said.</param>
/// <param name="Days">The number of days, for <see cref="WishDurationKind.Days"/>; null for any other.</param>
/// <remarks>Says how long members may be away: the text of a record would write it in a log.</remarks>
public sealed record WishDuration(WishDurationKind Kind, int? Days = null)
{
    #region Fields

    /// <summary>The fewest days.</summary>
    public const int MINIMUM_DAYS = 1;

    /// <summary>The most days.</summary>
    public const int MAXIMUM_DAYS = 365;

    #endregion Fields

    #region Public Methods

    /// <summary>The name of the type, and nothing of what it holds.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(WishDuration);

    #endregion Public Methods
}
