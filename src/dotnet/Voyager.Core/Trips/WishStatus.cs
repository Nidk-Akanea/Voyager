namespace Voyager.Core.Trips;

/// <summary>
/// Where the group stands about a wish: one column of the board. Fixed, since the app relies on it: a quote starts from
/// the selected wishes. It is apart from <see cref="WishKind"/>, which says what the wish is.
/// The numbers are what the storage keeps: never renumber, only add.
/// </summary>
public enum WishStatus
{
    /// <summary>Just noted: no one has dealt with it yet.</summary>
    New = 0,

    /// <summary>The group is interested, and has to refine it or talk about it.</summary>
    ToWorkOn = 1,

    /// <summary>The group wants it: the quotes start from it.</summary>
    Selected = 2,

    /// <summary>The group does not want it: kept in memory, so that no one notes it again.</summary>
    Rejected = 3,
}
