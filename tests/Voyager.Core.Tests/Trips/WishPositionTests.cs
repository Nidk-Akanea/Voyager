using System.Globalization;

using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class WishPositionTests
{
    #region Public Methods

    [TestMethod]
    [DataRow("47.5622, -2.8371", "47.5622", "-2.8371")]
    [DataRow("  47.5622,-2.8371 ", "47.5622", "-2.8371", DisplayName = "spaces around, none between")]
    [DataRow("+47.5622 , +2", "47.5622", "2", DisplayName = "plus signs, no decimals")]
    [DataRow("47.5622, \u22122.8371", "47.5622", "-2.8371", DisplayName = "the typographic minus sign")]
    [DataRow("0, 0", "0", "0", DisplayName = "off the coast of Africa, a point like any other")]
    [DataRow("-90, 180", "-90", "180", DisplayName = "the South Pole, on the antimeridian")]
    [DataRow("90, -180", "90", "-180", DisplayName = "the North Pole, on the antimeridian")]
    [DataRow("47.56224999, -2.83715001", "47.56225", "-2.83715", DisplayName = "rounded to six decimals")]
    public void Read_PairOfNumbers_GivesThePointLatitudeFirst(string text, string latitude, string longitude)
    {
        var point = WishPosition.Read(text).ShouldSucceed();

        point.Latitude.Should().Be(Number(latitude));
        point.Longitude.Should().Be(Number(longitude));
    }

    [TestMethod]
    [DataRow(null)]
    [DataRow("")]
    [DataRow(" \t ")]
    public void Read_Nothing_IsRefusedAsRequired(string? text) => ShouldBeRefused(text, TripsErrors.REQUIRED);

    [TestMethod]
    [DataRow("near Vannes")]
    [DataRow("47.5622", DisplayName = "one number")]
    [DataRow("47.5622 -2.8371", DisplayName = "no comma")]
    [DataRow("47,5622, -2,8371", DisplayName = "commas for the decimals")]
    [DataRow("47.5622, -2.8371, 12", DisplayName = "three numbers")]
    [DataRow("47°33'44\"N, 2°50'14\"W", DisplayName = "degrees, minutes and seconds")]
    [DataRow("4e1, 2", DisplayName = "an exponent")]
    [DataRow("NaN, 2")]
    [DataRow("٤٧, ٢", DisplayName = "other digits")]
    [DataRow("99999999999999999999999999999999, 2", DisplayName = "more than a number holds")]
    [DataRow("https://example.org/@47.5622,-2.8371", DisplayName = "the address of a map site")]
    public void Read_NotAPairOfNumbers_IsRefused(string text) => ShouldBeRefused(text, TripsErrors.MALFORMED);

    [TestMethod]
    [DataRow("95, 10")]
    [DataRow("-90.000001, 10")]
    [DataRow("10, 180.000001")]
    [DataRow("10, -181")]
    [DataRow("90.0000001, 0", DisplayName = "checked before it is rounded")]
    [DataRow("47,5622", DisplayName = "one number with a comma, read as a pair")]
    public void Read_NotOnTheEarth_IsRefused(string text) => ShouldBeRefused(text, TripsErrors.OUT_OF_RANGE);

    [TestMethod]
    public void Read_TooLong_IsRefused() =>
        ShouldBeRefused($"47.{new string('5', WishPosition.MAXIMUM_TEXT_LENGTH)}, 2", TripsErrors.TOO_LONG);

    [TestMethod]
    public void Read_InACultureThatWritesDecimalsWithAComma_ReadsTheSame()
    {
        var before = CultureInfo.CurrentCulture;
        CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo("fr-FR");
        try
        {
            WishPosition.Read("47.5622, -2.8371").ShouldSucceed().Latitude.Should().Be(47.5622m);
        }
        finally
        {
            CultureInfo.CurrentCulture = before;
        }
    }

    [TestMethod]
    public void GeoPoint_WrittenAsText_ShowsNothingOfWhereItIs() =>
        GeoPoint.TryCreate(47.5622m, -2.8371m)!.ToString().Should().NotContainAny("47", "2");

    #endregion Public Methods

    #region Private Methods

    private static decimal Number(string text) => decimal.Parse(text, CultureInfo.InvariantCulture);

    private static void ShouldBeRefused(string? text, string reason) =>
        WishPosition.Read(text).ShouldFailWith(TripsErrors.Invalid(TripsErrors.COORDINATES_FIELD, reason));

    #endregion Private Methods
}
