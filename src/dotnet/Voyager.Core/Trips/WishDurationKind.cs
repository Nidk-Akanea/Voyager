namespace Voyager.Core.Trips;

/// <summary>
/// How a member says a duration: with a usual word, from which no number of nights comes, or as a number of days. The
/// numbers are what the storage keeps: never renumber, only add.
/// </summary>
public enum WishDurationKind
{
    /// <summary>A weekend.</summary>
    Weekend = 1,

    /// <summary>The middle of a week.</summary>
    Midweek = 2,

    /// <summary>A week.</summary>
    Week = 3,

    /// <summary>A number of days (<see cref="WishDuration.Days"/>).</summary>
    Days = 4,
}
