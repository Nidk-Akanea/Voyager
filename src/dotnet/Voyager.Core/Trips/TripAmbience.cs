using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// The ambience of a trip, the same for the whole group: the image behind it, one of the collection or a picture of the
/// group, and how visible it is. The app draws its colors from it.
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
    public static readonly TripAmbience Default = new(Backdrop.Sea, null, DEFAULT_PRESENCE);

    #endregion Fields

    #region Private Constructors

    private TripAmbience(Backdrop backdrop, TripPictureId? picture, int presence)
    {
        Backdrop = backdrop;
        Picture = picture;
        Presence = presence;
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>
    /// The image of the collection behind the trip. With a picture, the one of a new trip: what is shown without the picture.
    /// </summary>
    public Backdrop Backdrop { get; }

    /// <summary>The picture of the group behind the trip; null for the image of the collection.</summary>
    public TripPictureId? Picture { get; }

    /// <summary>How visible the image is, in percent of what reading allows.</summary>
    public int Presence { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>
    /// Makes an ambience from the image of the collection a member chose.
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

        return WithCheckedPresence(backdrop, picture: null, presence);
    }

    /// <summary>
    /// Makes an ambience from the picture of the group a member chose.
    /// </summary>
    /// <param name="picture">The picture. The storage checks that it is one of the trip.</param>
    /// <param name="presence">The presence of the picture, in percent.</param>
    /// <returns>
    /// The ambience; or why it is refused: a presence below <see cref="MINIMUM_PRESENCE"/> or above
    /// <see cref="MAXIMUM_PRESENCE"/>.
    /// </returns>
    public static Result<TripAmbience> Create(TripPictureId picture, int presence) =>
        WithCheckedPresence(Default.Backdrop, picture, presence);

    /// <summary>
    /// Rebuilds an ambience that was already checked, as the storage gives it back.
    /// </summary>
    /// <param name="backdrop">The image of the collection.</param>
    /// <param name="picture">The picture of the group; null for the image of the collection.</param>
    /// <param name="presence">The presence of the image, in percent.</param>
    /// <returns>The ambience.</returns>
    public static TripAmbience Restore(Backdrop backdrop, TripPictureId? picture, int presence) =>
        new(backdrop, picture, presence);

    #endregion Public Methods

    #region Private Methods

    private static Result<TripAmbience> WithCheckedPresence(Backdrop backdrop, TripPictureId? picture, int presence) =>
        presence is < MINIMUM_PRESENCE or > MAXIMUM_PRESENCE
            ? Result.Failure<TripAmbience>(TripsErrors.Invalid(TripsErrors.BACKDROP_PRESENCE_FIELD, TripsErrors.OUT_OF_RANGE))
            : Result.Success(new TripAmbience(backdrop, picture, presence));

    #endregion Private Methods
}
