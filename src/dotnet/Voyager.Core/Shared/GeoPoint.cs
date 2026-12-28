namespace Voyager.Core.Shared;

/// <summary>
/// A point on the Earth: its latitude and its longitude in degrees, in WGS 84 like the GPS. Kept to six decimals, about ten
/// centimeters.
/// </summary>
/// <remarks>
/// Personal data: it may be the home of someone. The text of a record would write it, in a log or in the message of a
/// failed test: this one writes none.
/// </remarks>
public sealed record GeoPoint
{
    #region Fields

    /// <summary>The decimals kept.</summary>
    public const int DECIMALS = 6;

    /// <summary>The highest latitude, at the North Pole; the lowest is its opposite.</summary>
    public const int MAXIMUM_LATITUDE = 90;

    /// <summary>The highest longitude; the lowest is its opposite, on the same meridian.</summary>
    public const int MAXIMUM_LONGITUDE = 180;

    #endregion Fields

    #region Private Constructors

    private GeoPoint(decimal latitude, decimal longitude)
    {
        Latitude = latitude;
        Longitude = longitude;
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>The latitude, from -90 to 90: positive in the north.</summary>
    public decimal Latitude { get; }

    /// <summary>The longitude, from -180 to 180: positive in the east.</summary>
    public decimal Longitude { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>Makes a point, rounded to <see cref="DECIMALS"/>.</summary>
    /// <param name="latitude">The latitude.</param>
    /// <param name="longitude">The longitude.</param>
    /// <returns>The point; null when it is not on the Earth.</returns>
    public static GeoPoint? TryCreate(decimal latitude, decimal longitude) =>
        Math.Abs(latitude) <= MAXIMUM_LATITUDE && Math.Abs(longitude) <= MAXIMUM_LONGITUDE
            ? Restore(latitude, longitude)
            : null;

    /// <summary>Rebuilds a point that was already checked, as the storage gives it back.</summary>
    /// <param name="latitude">The latitude.</param>
    /// <param name="longitude">The longitude.</param>
    /// <returns>The point.</returns>
    public static GeoPoint Restore(decimal latitude, decimal longitude) =>
        new(Math.Round(latitude, DECIMALS), Math.Round(longitude, DECIMALS));

    /// <summary>The name of the type, and nothing of what it holds.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(GeoPoint);

    #endregion Public Methods
}
