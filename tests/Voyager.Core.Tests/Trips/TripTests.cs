using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class TripTests
{
    #region Public Methods

    #region Creation

    [TestMethod]
    public void Create_ValidName_KeepsIdentityGroupAndCreator()
    {
        var id = TripId.New();
        var group = GroupId.New();
        var creator = UserId.New();

        var trip = Trip.Create(id, group, creator, "Summer in Brittany", creatorTraveler: null).ShouldSucceed();

        trip.Id.Should().Be(id);
        trip.GroupId.Should().Be(group);
        trip.CreatorId.Should().Be(creator);
        trip.Name.Should().Be("Summer in Brittany");
    }

    [TestMethod]
    public void Create_WithCreatorTraveler_HasThatTravelerAlone()
    {
        var traveler = TravelerId.New();

        var trip = Create("Summer in Brittany", traveler).ShouldSucceed();

        trip.Travelers.Should().Equal(traveler);
    }

    [TestMethod]
    public void Create_WithoutCreatorTraveler_HasNoTraveler()
    {
        var trip = Create("Summer in Brittany").ShouldSucceed();

        trip.Travelers.Should().BeEmpty();
    }

    [TestMethod]
    [DataRow(null)]
    [DataRow("")]
    [DataRow("   ")]
    [DataRow("‮\n")]
    public void Create_NameMissingOrBlank_IsRefusedAsRequired(string? name)
    {
        var result = Create(name);

        result.ShouldFailWith(TripsErrors.Invalid(TripsErrors.NAME_FIELD, TripsErrors.REQUIRED));
    }

    [TestMethod]
    public void Create_NameOf100Characters_IsAccepted()
    {
        var result = Create(new string('a', 100));

        result.IsSuccess.Should().BeTrue();
    }

    [TestMethod]
    public void Create_NameOf101Characters_IsRefusedAsTooLong()
    {
        var result = Create(new string('a', 101));

        result.ShouldFailWith(TripsErrors.Invalid(TripsErrors.NAME_FIELD, TripsErrors.TOO_LONG));
    }

    [TestMethod]
    public void Create_NameWithSpacesControlAndBidirectionalCharacters_IsCleaned()
    {
        var trip = Create("  Summer\n in ‮Brittany\t ").ShouldSucceed();

        trip.Name.Should().Be("Summer in Brittany");
    }

    #endregion Creation

    #region Rename

    [TestMethod]
    public void Rename_ValidName_KeepsIdentityCreatorGroupAndTravelers()
    {
        var first = TravelerId.New();
        var second = TravelerId.New();
        var trip = new TripBuilder().WithName("Summer in Brittany").WithTravelers(first, second).Build();

        var renamed = trip.Rename("Brittany 2027").ShouldSucceed();

        renamed.Name.Should().Be("Brittany 2027");
        renamed.Id.Should().Be(trip.Id);
        renamed.CreatorId.Should().Be(trip.CreatorId);
        renamed.GroupId.Should().Be(trip.GroupId);
        renamed.Travelers.Should().Equal(first, second);
    }

    [TestMethod]
    public void Rename_InvalidName_IsRefusedAndTheTripIsUnchanged()
    {
        var trip = new TripBuilder().WithName("Summer in Brittany").Build();

        var result = trip.Rename(new string('a', 101));

        result.ShouldFailWith(TripsErrors.Invalid(TripsErrors.NAME_FIELD, TripsErrors.TOO_LONG));
        trip.Name.Should().Be("Summer in Brittany");
    }

    [TestMethod]
    public void Rename_BlankName_IsRefusedAsRequired()
    {
        var trip = new TripBuilder().Build();

        var result = trip.Rename("   ");

        result.ShouldFailWith(TripsErrors.Invalid(TripsErrors.NAME_FIELD, TripsErrors.REQUIRED));
    }

    [TestMethod]
    public void Rename_NameWithSpaces_IsTrimmed()
    {
        var trip = new TripBuilder().Build();

        var renamed = trip.Rename("  Brittany 2027  ").ShouldSucceed();

        renamed.Name.Should().Be("Brittany 2027");
    }

    #endregion Rename

    #region Travelers

    [TestMethod]
    public void WithTraveler_NewTraveler_IsAddedAfterTheOthers()
    {
        var first = TravelerId.New();
        var second = TravelerId.New();
        var trip = new TripBuilder().WithTravelers(first).Build();

        var updated = trip.WithTraveler(second);

        updated.Travelers.Should().Equal(first, second);
    }

    [TestMethod]
    public void WithTraveler_AddedOneAfterTheOther_KeepsTheOrderOfAddition()
    {
        var first = TravelerId.New();
        var second = TravelerId.New();
        var third = TravelerId.New();
        var trip = new TripBuilder().Build();

        var updated = trip.WithTraveler(third).WithTraveler(first).WithTraveler(second);

        updated.Travelers.Should().Equal(third, first, second);
    }

    [TestMethod]
    public void WithTraveler_TravelerAlreadyThere_ReturnsTheSameTrip()
    {
        var traveler = TravelerId.New();
        var trip = new TripBuilder().WithTravelers(traveler).Build();

        var updated = trip.WithTraveler(traveler);

        updated.Should().BeSameAs(trip);
        updated.Travelers.Should().Equal(traveler);
    }

    [TestMethod]
    public void WithTraveler_NewTraveler_LeavesTheOriginalTripUnchanged()
    {
        var trip = new TripBuilder().Build();

        _ = trip.WithTraveler(TravelerId.New());

        trip.Travelers.Should().BeEmpty();
    }

    [TestMethod]
    public void WithoutTraveler_TravelerThere_RemovesItAndKeepsTheOthersInOrder()
    {
        var first = TravelerId.New();
        var second = TravelerId.New();
        var third = TravelerId.New();
        var trip = new TripBuilder().WithTravelers(first, second, third).Build();

        var updated = trip.WithoutTraveler(second);

        updated.Travelers.Should().Equal(first, third);
        trip.Travelers.Should().Equal(first, second, third);
    }

    [TestMethod]
    public void WithoutTraveler_TravelerNotThere_ReturnsTheSameTrip()
    {
        var trip = new TripBuilder().WithTravelers(TravelerId.New()).Build();

        var updated = trip.WithoutTraveler(TravelerId.New());

        updated.Should().BeSameAs(trip);
    }

    [TestMethod]
    public void WithoutTraveler_LastTraveler_LeavesATripWithNoTraveler()
    {
        var traveler = TravelerId.New();
        var trip = new TripBuilder().WithTravelers(traveler).Build();

        var updated = trip.WithoutTraveler(traveler);

        updated.Travelers.Should().BeEmpty();
    }

    [TestMethod]
    public void Includes_TravelerThereOrNot_TellsWhich()
    {
        var there = TravelerId.New();
        var trip = new TripBuilder().WithTravelers(there).Build();

        trip.Includes(there).Should().BeTrue();
        trip.Includes(TravelerId.New()).Should().BeFalse();
    }

    [TestMethod]
    public void Restore_StoredTrip_KeepsEverythingIncludingTheOrder()
    {
        var first = TravelerId.New();
        var second = TravelerId.New();
        var id = TripId.New();
        var group = GroupId.New();
        var creator = UserId.New();

        var trip = Trip.Restore(id, group, creator, "Summer in Brittany", 75, TripAmbience.Restore(Backdrop.City, 0), [second, first]);

        trip.Id.Should().Be(id);
        trip.GroupId.Should().Be(group);
        trip.CreatorId.Should().Be(creator);
        trip.AgreementThreshold.Should().Be(75);
        trip.Ambience.Should().Be(TripAmbience.Restore(Backdrop.City, 0));
        trip.Travelers.Should().Equal(second, first);
    }

    #endregion Travelers

    #region Agreement threshold

    [TestMethod]
    public void Create_NewTrip_AsksForSixtyPercent()
    {
        Create("Summer in Brittany").ShouldSucceed().AgreementThreshold.Should().Be(60);
    }

    [TestMethod]
    [DataRow(1)]
    [DataRow(80)]
    [DataRow(100)]
    public void ChangeAgreementThreshold_Allowed_ChangesNothingElse(int threshold)
    {
        var trip = new TripBuilder().WithTravelers(TravelerId.New()).Build();

        var changed = trip.ChangeAgreementThreshold(threshold).ShouldSucceed();

        changed.Should().BeEquivalentTo(trip, options => options.Excluding(other => other.AgreementThreshold));
        changed.AgreementThreshold.Should().Be(threshold);
    }

    [TestMethod]
    [DataRow(-1)]
    [DataRow(0)]
    [DataRow(101)]
    [DataRow(int.MaxValue)]
    public void ChangeAgreementThreshold_OutOfRange_IsRefused(int threshold)
    {
        new TripBuilder().Build().ChangeAgreementThreshold(threshold)
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.AGREEMENT_THRESHOLD_FIELD, TripsErrors.OUT_OF_RANGE));
    }

    [TestMethod]
    public void OtherChanges_KeepTheAgreementThreshold()
    {
        var traveler = TravelerId.New();
        var trip = new TripBuilder().WithAgreementThreshold(80).Build();

        trip.Rename("Brittany 2027").Value.AgreementThreshold.Should().Be(80);
        trip.WithTraveler(traveler).AgreementThreshold.Should().Be(80);
        trip.WithTraveler(traveler).WithoutTraveler(traveler).AgreementThreshold.Should().Be(80);
    }

    #endregion Agreement threshold

    #region Ambience

    [TestMethod]
    public void Create_NewTrip_HasTheSeaAtSixtyPercent()
    {
        var ambience = Create("Summer in Brittany").ShouldSucceed().Ambience;

        ambience.Backdrop.Should().Be(Backdrop.Sea);
        ambience.Presence.Should().Be(60);
    }

    [TestMethod]
    public void WithAmbience_AnotherOne_ChangesNothingElse()
    {
        var trip = new TripBuilder().WithAgreementThreshold(80).WithTravelers(TravelerId.New()).Build();
        var mountain = TripAmbience.Restore(Backdrop.Mountain, 30);

        var changed = trip.WithAmbience(mountain);

        changed.Should().BeEquivalentTo(trip, options => options.Excluding(other => other.Ambience));
        changed.Ambience.Should().Be(mountain);
    }

    [TestMethod]
    public void OtherChanges_KeepTheAmbience()
    {
        var traveler = TravelerId.New();
        var trip = new TripBuilder().WithAmbience(Backdrop.Desert, 0).Build();

        trip.Rename("Brittany 2027").Value.Ambience.Should().Be(trip.Ambience);
        trip.ChangeAgreementThreshold(80).Value.Ambience.Should().Be(trip.Ambience);
        trip.WithTraveler(traveler).Ambience.Should().Be(trip.Ambience);
        trip.WithTraveler(traveler).WithoutTraveler(traveler).Ambience.Should().Be(trip.Ambience);
    }

    #endregion Ambience

    #endregion Public Methods

    #region Private Methods

    private static Result<Trip> Create(string? name, TravelerId? creatorTraveler = null) =>
        Trip.Create(TripId.New(), GroupId.New(), UserId.New(), name, creatorTraveler);

    #endregion Private Methods
}
