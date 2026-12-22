namespace Voyager.Core.Trips;

/// <summary>
/// The type of a wish. A wish is noted first and classed while the group refines the wishes ("du générique au précis").
/// </summary>
public enum WishKind
{
    /// <summary>Not classed yet.</summary>
    Unclassified,

    /// <summary>An orientation of the trip: nature, culture, beach...</summary>
    Theme,

    /// <summary>A place considered for the trip, as a text for now: a country, a region, a city.</summary>
    Destination,

    /// <summary>A thing the group would like to do.</summary>
    Activity,
}
