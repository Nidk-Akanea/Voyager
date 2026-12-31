namespace Voyager.Core.Trips;

/// <summary>
/// The image behind a trip, from the collection delivered with Voyager: the app holds the pictures. The numbers are what
/// the storage keeps: never renumber, only add.
/// </summary>
public enum Backdrop
{
    /// <summary>The sea in the daytime, which every trip starts with.</summary>
    Sea = 1,

    /// <summary>The sea in the evening.</summary>
    SeaInTheEvening = 2,

    /// <summary>Mountains.</summary>
    Mountain = 3,

    /// <summary>The countryside.</summary>
    Countryside = 4,

    /// <summary>A desert.</summary>
    Desert = 5,

    /// <summary>A city.</summary>
    City = 6,
}
