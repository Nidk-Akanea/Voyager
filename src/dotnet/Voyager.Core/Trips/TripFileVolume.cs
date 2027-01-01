namespace Voyager.Core.Trips;

/// <summary>
/// What the files of a trip weigh together: its pictures, the images of its wishes and the files attached to them. They are
/// in the database of the server, whose size has to stay bounded (ADR-0023).
/// </summary>
/// <param name="UsedBytes">Their weight.</param>
public readonly record struct TripFileVolume(long UsedBytes)
{
    #region Fields

    /// <summary>The most the files of a trip may weigh: 500 MiB.</summary>
    public const long MAXIMUM_BYTES = 500L * 1024 * 1024;

    /// <summary>From where the members are told that little room is left: 400 MiB.</summary>
    public const long WARNING_BYTES = 400L * 1024 * 1024;

    #endregion Fields

    #region Properties

    /// <summary>Whether little room is left.</summary>
    public bool IsNearlyFull => UsedBytes >= WARNING_BYTES;

    #endregion Properties

    #region Public Methods

    /// <summary>Weighs the files of a trip.</summary>
    /// <param name="wishes">All its wishes, whatever their status.</param>
    /// <param name="pictures">All its pictures.</param>
    /// <returns>What they weigh.</returns>
    public static TripFileVolume Of(IEnumerable<Wish> wishes, TripPictures pictures) =>
        new(wishes.Sum(
            wish => wish.Images.All.Sum(image => (long)image.ByteCount)
                + wish.Attachments.All.Sum(attachment => (long)attachment.ByteCount))
            + pictures.All.Sum(picture => (long)picture.ByteCount));

    /// <summary>Whether a file may still be added.</summary>
    /// <param name="bytes">What it weighs.</param>
    /// <returns>True when the trip has room for it.</returns>
    public bool HasRoomFor(long bytes) => UsedBytes + bytes <= MAXIMUM_BYTES;

    #endregion Public Methods
}
