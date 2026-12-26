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

    /// <summary>
    /// A place to see, as a text for now: a country, a city, a lighthouse. Other wishes may be attached to it: it is then
    /// their destination.
    /// </summary>
    Place = 2,

    /// <summary>A thing the group would like to do.</summary>
    Activity = 3,

    /// <summary>When to leave, or for how long: a month, a long weekend.</summary>
    Time = 4,

    /// <summary>A way to travel: a night train, a camper van.</summary>
    Transport = 5,

    /// <summary>A place to sleep, wanted for itself: a night in a lighthouse.</summary>
    Lodging = 6,
}
