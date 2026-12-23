namespace Voyager.Core.Trips;

/// <summary>
/// The type of a wish. A wish is noted first and classed while the group refines the wishes ("du générique au précis").
/// The numbers are what the storage keeps: never renumber, only add.
/// </summary>
public enum WishKind
{
    /// <summary>Not classed yet.</summary>
    Unclassified = 0,

    /// <summary>An orientation of the trip: nature, culture, beach...</summary>
    Theme = 1,

    /// <summary>A place considered for the trip, as a text for now: a country, a region, a city.</summary>
    Destination = 2,

    /// <summary>A thing the group would like to do.</summary>
    Activity = 3,
}
