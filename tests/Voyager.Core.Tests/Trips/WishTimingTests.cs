using AwesomeAssertions;

using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

/// <summary>
/// The period and the duration of a wish (docs/specs/projet-details-d-une-envie.md, "La période et la durée"): what is
/// accepted, and why the rest is refused.
/// </summary>
[TestClass]
public sealed class WishTimingTests
{
    #region Public Methods

    [TestMethod]
    [DataRow(2000, null, null)]
    [DataRow(2100, null, null)]
    [DataRow(null, WishSeason.Spring, null)]
    [DataRow(2027, WishSeason.Summer, null)]
    [DataRow(2025, WishSeason.Autumn, null)]
    [DataRow(null, WishSeason.Winter, null)]
    [DataRow(null, null, 1)]
    [DataRow(2027, null, 12)]
    public void Validate_PeriodThatExists_IsKeptAsGiven(int? year, WishSeason? season, int? month)
    {
        var timing = new WishTiming(new WishPeriod(year, season, month), null);

        WishTiming.Validate(timing).ShouldSucceed().Should().Be(timing);
    }

    [TestMethod]
    [DataRow(null, null, null)]
    [DataRow(null, WishSeason.Summer, 7)]
    [DataRow(2027, WishSeason.Summer, 7)]
    [DataRow(null, (WishSeason)0, null)]
    [DataRow(null, (WishSeason)5, null)]
    [DataRow(null, null, 0)]
    [DataRow(2027, null, 13)]
    [DataRow(1999, null, 13)]
    public void Validate_PeriodThatSaysNothingOrTooMuchOrDoesNotExist_IsMalformed(int? year, WishSeason? season, int? month) =>
        WishTiming.Validate(new WishTiming(new WishPeriod(year, season, month), null))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.PERIOD_FIELD, TripsErrors.MALFORMED));

    [TestMethod]
    [DataRow(1999)]
    [DataRow(2101)]
    [DataRow(0)]
    [DataRow(-2027)]
    public void Validate_YearOutOfRange_IsRefusedAloneOrWithASeason(int year)
    {
        var refusal = TripsErrors.Invalid(TripsErrors.YEAR_FIELD, TripsErrors.OUT_OF_RANGE);

        WishTiming.Validate(new WishTiming(new WishPeriod(year, null, null), null)).ShouldFailWith(refusal);
        WishTiming.Validate(new WishTiming(new WishPeriod(year, WishSeason.Summer, null), null)).ShouldFailWith(refusal);
    }

    [TestMethod]
    [DataRow(WishDurationKind.Weekend, null)]
    [DataRow(WishDurationKind.Midweek, null)]
    [DataRow(WishDurationKind.Week, null)]
    [DataRow(WishDurationKind.Days, 1)]
    [DataRow(WishDurationKind.Days, 365)]
    public void Validate_DurationThatExists_IsKeptAsGiven(WishDurationKind kind, int? days)
    {
        var timing = new WishTiming(null, new WishDuration(kind, days));

        WishTiming.Validate(timing).ShouldSucceed().Should().Be(timing);
    }

    [TestMethod]
    [DataRow(0)]
    [DataRow(-1)]
    [DataRow(366)]
    [DataRow(400)]
    public void Validate_DaysOutOfRange_IsRefused(int days) =>
        WishTiming.Validate(new WishTiming(null, new WishDuration(WishDurationKind.Days, days)))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.DAYS_FIELD, TripsErrors.OUT_OF_RANGE));

    [TestMethod]
    [DataRow(WishDurationKind.Days, null)]
    [DataRow(WishDurationKind.Weekend, 2)]
    [DataRow((WishDurationKind)0, null)]
    [DataRow((WishDurationKind)5, null)]
    public void Validate_DurationWithoutItsDaysOrWithSomeItDoesNotHave_IsMalformed(WishDurationKind kind, int? days) =>
        WishTiming.Validate(new WishTiming(null, new WishDuration(kind, days)))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.DURATION_FIELD, TripsErrors.MALFORMED));

    [TestMethod]
    public void Validate_BothOrNone_IsAccepted()
    {
        var july = new WishTiming(new WishPeriod(null, null, 7), new WishDuration(WishDurationKind.Week));

        WishTiming.Validate(july).ShouldSucceed().Should().Be(july);
        WishTiming.Validate(WishTiming.None).ShouldSucceed().Should().Be(WishTiming.None);
    }

    [TestMethod]
    public void ToString_ShowsNothingOfWhatWasChosen() =>
        new WishTiming(new WishPeriod(2027, WishSeason.Summer, null), new WishDuration(WishDurationKind.Days, 10))
            .ToString().Should().NotContainAny("2027", "Summer", "10");

    #endregion Public Methods
}
