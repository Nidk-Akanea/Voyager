using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// The pictures the group added to a trip, from the oldest. At most one is behind the trip (<see cref="TripAmbience"/>); the
/// others stay until a member removes them.
/// </summary>
public sealed class TripPictures
{
    #region Fields

    /// <summary>The most pictures a trip may have.</summary>
    public const int MAXIMUM_COUNT = 5;

    /// <summary>No picture, as for a new trip.</summary>
    public static readonly TripPictures None = new([]);

    #endregion Fields

    #region Public Constructors

    /// <summary>Gathers pictures that were already checked.</summary>
    /// <param name="pictures">The pictures, in any order.</param>
    public TripPictures(IEnumerable<TripPicture> pictures) =>
        All = [.. pictures.OrderBy(picture => picture.CreatedAt).ThenBy(picture => picture.Id.Value)];

    #endregion Public Constructors

    #region Properties

    /// <summary>The pictures, from the oldest.</summary>
    public IReadOnlyList<TripPicture> All { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>Adds a picture after the others.</summary>
    /// <param name="picture">The picture.</param>
    /// <param name="volume">What the files of the trip weigh, of every kind.</param>
    /// <returns>
    /// The pictures with it, or the same ones when it was sent again; or why it is refused:
    /// <see cref="TripsErrors.IdAlreadyUsed"/>, <see cref="TripsErrors.TooManyPictures"/> or
    /// <see cref="TripsErrors.NoRoomLeft"/>.
    /// </returns>
    public Result<TripPictures> Add(TripPicture picture, TripFileVolume volume)
    {
        ArgumentNullException.ThrowIfNull(picture);
        if (All.FirstOrDefault(other => other.Id == picture.Id) is { } existing)
        {
            return existing.IsTheSameAdditionAs(picture)
                ? Result.Success(this)
                : Result.Failure<TripPictures>(TripsErrors.IdAlreadyUsed);
        }

        if (All.Count >= MAXIMUM_COUNT)
        {
            return Result.Failure<TripPictures>(TripsErrors.TooManyPictures);
        }

        return volume.HasRoomFor(picture.ByteCount)
            ? Result.Success(new TripPictures(All.Append(picture)))
            : Result.Failure<TripPictures>(TripsErrors.NoRoomLeft);
    }

    #endregion Public Methods
}
