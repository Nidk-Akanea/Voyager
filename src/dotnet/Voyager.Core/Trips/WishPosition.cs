using System.Globalization;
using System.Text.RegularExpressions;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// Reads the coordinates a member gives as the position of a wish, written as the map sites show them:
/// <c>47.5622, -2.8371</c>, the latitude first, in decimal degrees.
/// </summary>
public static partial class WishPosition
{
    #region Fields

    /// <summary>The most characters of a text of coordinates.</summary>
    public const int MAXIMUM_TEXT_LENGTH = 100;

    // U+2212, which some sites write in front of a negative number.
    private const char MINUS_SIGN = '\u2212';

    #endregion Fields

    #region Public Methods

    /// <summary>Reads the coordinates.</summary>
    /// <param name="text">What the member typed or pasted.</param>
    /// <returns>
    /// The point; or why it is refused, on <see cref="TripsErrors.COORDINATES_FIELD"/>: nothing, not a pair of numbers, or a
    /// latitude or a longitude that does not exist.
    /// </returns>
    public static Result<GeoPoint> Read(string? text)
    {
        var cleaned = TextField.Validate(text, TripsErrors.COORDINATES_FIELD, MAXIMUM_TEXT_LENGTH, required: true);
        if (cleaned.IsFailure)
        {
            return Result.Failure<GeoPoint>(cleaned.Error);
        }

        var pair = Pair().Match(cleaned.Value!.Replace(MINUS_SIGN, '-'));
        if (!pair.Success
            || !TryParse(pair.Groups["latitude"], out var latitude)
            || !TryParse(pair.Groups["longitude"], out var longitude))
        {
            return Refuse(TripsErrors.MALFORMED);
        }

        return GeoPoint.TryCreate(latitude, longitude) is { } point
            ? Result.Success(point)
            : Refuse(TripsErrors.OUT_OF_RANGE);
    }

    #endregion Public Methods

    #region Private Methods

    // The decimals are after a point, never a comma, which is between the two numbers: "47,5" would be read as two.
    [GeneratedRegex(
        @"^(?<latitude>[+-]?[0-9]+(\.[0-9]+)?)\s*,\s*(?<longitude>[+-]?[0-9]+(\.[0-9]+)?)$",
        RegexOptions.CultureInvariant | RegexOptions.ExplicitCapture | RegexOptions.NonBacktracking)]
    private static partial Regex Pair();

    private static Result<GeoPoint> Refuse(string reason) =>
        Result.Failure<GeoPoint>(TripsErrors.Invalid(TripsErrors.COORDINATES_FIELD, reason));

    // False past what a decimal holds.
    private static bool TryParse(Group number, out decimal value) =>
        decimal.TryParse(
            number.ValueSpan,
            NumberStyles.AllowLeadingSign | NumberStyles.AllowDecimalPoint,
            CultureInfo.InvariantCulture,
            out value);

    #endregion Private Methods
}
