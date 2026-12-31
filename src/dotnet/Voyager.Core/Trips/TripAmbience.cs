using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// The ambience of a trip, the same for the whole group: the image behind it, and how visible it is. The app draws its
/// colors from it.
/// </summary>
public sealed record TripAmbience
{
    #region Fields

    /// <summary>The presence of the image of a new trip, in percent.</summary>
    public const int DEFAULT_PRESENCE = 60;

    /// <summary>The highest presence: as visible as reading allows, which the app computes for each image.</summary>
    public const int MAXIMUM_PRESENCE = 100;

    /// <summary>The lowest presence: no image at all.</summary>
    public const int MINIMUM_PRESENCE = 0;

    /// <summary>The ambience of a new trip.</summary>
    public static readonly TripAmbience Default = new(Backdrop.Sea, DEFAULT_PRESENCE);

    #endregion Fields

    #region Private Constructors

    private TripAmbience(Backdrop backdrop, int presence)
    {
        Backdrop = backdrop;
        Presence = presence;
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>The image behind the trip.</summary>
    public Backdrop Backdrop { get; }

    /// <summary>How visible the image is, in percent of what reading allows.</summary>
    public int Presence { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>
    /// Makes an ambience from what a member chose.
    /// </summary>
    /// <param name="backdrop">The image.</param>
    /// <param name="presence">The presence of the image, in percent.</param>
    /// <returns>
    /// The ambience; or why it is refused: an image that is not in the collection, or a presence below
    /// <see cref="MINIMUM_PRESENCE"/> or above <see cref="MAXIMUM_PRESENCE"/>.
    /// </returns>
    public static Result<TripAmbience> Create(Backdrop backdrop, int presence)
    {
        if (!Enum.IsDefined(backdrop))
        {
            return Result.Failure<TripAmbience>(TripsErrors.Invalid(TripsErrors.BACKDROP_FIELD, TripsErrors.MALFORMED));
        }

        return presence is < MINIMUM_PRESENCE or > MAXIMUM_PRESENCE
            ? Result.Failure<TripAmbience>(TripsErrors.Invalid(TripsErrors.BACKDROP_PRESENCE_FIELD, TripsErrors.OUT_OF_RANGE))
            : Result.Success(new TripAmbience(backdrop, presence));
    }

    /// <summary>
    /// Rebuilds an ambience that was already checked, as the storage gives it back.
    /// </summary>
    /// <param name="backdrop">The image.</param>
    /// <param name="presence">The presence of the image, in percent.</param>
    /// <returns>The ambience.</returns>
    public static TripAmbience Restore(Backdrop backdrop, int presence) => new(backdrop, presence);

    #endregion Public Methods
}
