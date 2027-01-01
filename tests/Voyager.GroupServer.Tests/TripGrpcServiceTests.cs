using AwesomeAssertions;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.GroupServer.Api;

using static Voyager.GroupServer.Tests.TripsServer;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The trips of the caller's groups over gRPC (proto/voyager/trips/v1/trips.proto): each call reaches its use case, and
/// the messages and the refusals say what the core did. The rules themselves are tested in Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class TripGrpcServiceTests
{
    #region Fields

    // A group the caller is not a member of.
    private const string OTHER_GROUP = "01960000-0000-7000-8000-0000000000aa";

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task CreateTrip_InTheDevelopmentGroup_ReturnsATripCreatedByTheCallerWithTheProfileAsFirstTraveler()
    {
        using var server = new TripsServer();
        var profile = await server.CreateProfileAsync();
        var id = NewId();

        var response = await server.Trips.CreateTripAsync(new CreateTripRequest { TripId = id, GroupId = DevelopmentGroup, Name = "Lisbon in spring" });

        response.Trip.Should().Be(new Trip
        {
            TripId = id,
            GroupId = DevelopmentGroup,
            Name = "Lisbon in spring",
            CreatedByMe = true,
            AgreementThreshold = 60,
            Ambience = new TripAmbience { Backdrop = Backdrop.Sea, Presence = 60 },
            TravelerIds = { profile.TravelerId },
        });
    }

    [TestMethod]
    public async Task CreateTrip_CallerWithoutProfile_HasNoTraveler()
    {
        using var server = new TripsServer();

        var trip = await server.CreateTripAsync();

        trip.TravelerIds.Should().BeEmpty();
    }

    [TestMethod]
    public async Task ListTrips_TwoTrips_ReturnsThemInTheOrderTheyWereCreated()
    {
        using var server = new TripsServer();
        var first = await server.CreateTripAsync("Lisbon in spring");
        var second = await server.CreateTripAsync("Weekend in Ghent");

        var response = await server.Trips.ListTripsAsync(new ListTripsRequest { GroupId = DevelopmentGroup });

        response.Trips.Should().Equal(first, second);
    }

    [TestMethod]
    public async Task CreateTrip_WithABackdrop_ReturnsATripWithIt()
    {
        using var server = new TripsServer();

        var response = await server.Trips.CreateTripAsync(new CreateTripRequest
        {
            TripId = NewId(),
            GroupId = DevelopmentGroup,
            Name = "Tour of the Alps",
            Backdrop = Backdrop.Mountain,
        });

        response.Trip.Ambience.Should().Be(new TripAmbience { Backdrop = Backdrop.Mountain, Presence = 60 });
    }

    [TestMethod]
    public async Task CreateTrip_BackdropOfANewerApp_IsRefusedOnTheBackdropField()
    {
        using var server = new TripsServer();

        var call = async () => await server.Trips.CreateTripAsync(new CreateTripRequest
        {
            TripId = NewId(),
            GroupId = DevelopmentGroup,
            Name = "Tour of the Alps",
            Backdrop = (Backdrop)999,
        });

        await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "BACKDROP_MALFORMED");
    }

    [TestMethod]
    public async Task ListTrips_TripWithTravelersAndWishes_ReturnsWhatTheHomeShows()
    {
        using var server = new TripsServer();
        var profile = await server.CreateProfileAsync();
        var quiet = await server.CreateTripAsync();
        var (awaited, _) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        var response = await server.Trips.ListTripsAsync(new ListTripsRequest { GroupId = DevelopmentGroup });

        response.Trips.Select(trip => trip.TripId).Should().Equal(quiet.TripId, awaited);
        response.Travelers.Should().Equal(new TravelerSummary
        {
            TravelerId = profile.TravelerId,
            Name = profile.Name,
            Nickname = profile.Nickname,
            AvatarFormat = profile.AvatarFormat,
        });
        response.AwaitedOpinions.Should().Equal(new Dictionary<string, int> { [awaited] = 1 });
    }

    [TestMethod]
    public async Task GetTrip_SeveralTravelers_ReturnsThemInFullInTheOrderOfTheTrip()
    {
        using var server = new TripsServer();
        var profile = await server.CreateProfileAsync();
        var child = await server.DeclareAsync(Details("Child C", "Cee", Date(2018, 2, 28), "Allergic to nuts."));
        var other = await server.DeclareAsync(Details("Traveler B"));
        var trip = await server.CreateTripAsync();
        await server.Trips.AddTravelerToTripAsync(new AddTravelerToTripRequest { TripId = trip.TripId, TravelerId = child.TravelerId });
        await server.Trips.AddTravelerToTripAsync(new AddTravelerToTripRequest { TripId = trip.TripId, TravelerId = other.TravelerId });

        var response = await server.Trips.GetTripAsync(new GetTripRequest { TripId = trip.TripId });

        response.Trip.TravelerIds.Should().Equal(profile.TravelerId, child.TravelerId, other.TravelerId);
        response.Travelers.Should().Equal(profile, child, other);
    }

    [TestMethod]
    [DataRow("not-a-uuid", DisplayName = "not a UUID")]
    [DataRow("01960000-0000-7000-8000-0000000000ff", DisplayName = "an unknown trip")]
    public async Task GetTrip_TripThatDoesNotExist_IsRefusedAsTripNotFound(string id)
    {
        using var server = new TripsServer();

        var call = async () => await server.Trips.GetTripAsync(new GetTripRequest { TripId = id });

        await ShouldBeRefusedAsync(call, StatusCode.NotFound, "TRIP_NOT_FOUND");
    }

    [TestMethod]
    public async Task RenameTrip_NewName_ReturnsAndKeepsTheRenamedTrip()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync("Lisbon in spring");

        var response = await server.Trips.RenameTripAsync(new RenameTripRequest { TripId = trip.TripId, Name = "Lisbon and Porto" });

        response.Trip.Name.Should().Be("Lisbon and Porto");
        response.Trip.TripId.Should().Be(trip.TripId);
        (await server.Trips.ListTripsAsync(new ListTripsRequest { GroupId = DevelopmentGroup })).Trips.Should().ContainSingle()
            .Which.Name.Should().Be("Lisbon and Porto");
    }

    [TestMethod]
    public async Task RenameTrip_EmptyName_IsRefusedOnTheNameField()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();

        var call = async () => await server.Trips.RenameTripAsync(new RenameTripRequest { TripId = trip.TripId, Name = string.Empty });

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "NAME_REQUIRED");
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "name");
    }

    [TestMethod]
    public async Task ChangeAgreementThreshold_OfANewTrip_GoesFromSixtyToTheNewOne()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        trip.AgreementThreshold.Should().Be(60);

        var response = await server.Trips.ChangeAgreementThresholdAsync(
            new ChangeAgreementThresholdRequest { TripId = trip.TripId, AgreementThreshold = 80 });

        response.Trip.Should().Be(new Trip(trip) { AgreementThreshold = 80 });
        (await server.Trips.GetTripAsync(new GetTripRequest { TripId = trip.TripId })).Trip.Should().Be(response.Trip);
    }

    [TestMethod]
    [DataRow(0, DisplayName = "no threshold")]
    [DataRow(101)]
    public async Task ChangeAgreementThreshold_OutOfRange_IsRefusedOnTheField(int threshold)
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();

        var call = async () => await server.Trips.ChangeAgreementThresholdAsync(
            new ChangeAgreementThresholdRequest { TripId = trip.TripId, AgreementThreshold = threshold });

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "AGREEMENT_THRESHOLD_OUT_OF_RANGE");
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "agreement-threshold");
    }

    [TestMethod]
    public async Task ChangeAgreementThreshold_TripOfAnotherGroup_IsRefusedAsTripNotFound()
    {
        using var server = new TripsServer();
        var foreign = server.SeedWishOfSomeoneElse(NewId()).TripId;

        var call = async () => await server.Trips.ChangeAgreementThresholdAsync(
            new ChangeAgreementThresholdRequest { TripId = foreign, AgreementThreshold = 80 });

        await ShouldBeRefusedAsync(call, StatusCode.NotFound, "TRIP_NOT_FOUND");
    }

    [TestMethod]
    [DataRow(Backdrop.Sea)]
    [DataRow(Backdrop.SeaInTheEvening)]
    [DataRow(Backdrop.Mountain)]
    [DataRow(Backdrop.Countryside)]
    [DataRow(Backdrop.Desert)]
    [DataRow(Backdrop.City)]
    public async Task ChangeTripAmbience_ImageOfTheCollection_IsGivenBackWithNothingElseChanged(Backdrop backdrop)
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var ambience = new TripAmbience { Backdrop = backdrop, Presence = 0 };

        var response = await server.Trips.ChangeTripAmbienceAsync(
            new ChangeTripAmbienceRequest { TripId = trip.TripId, Ambience = ambience });

        response.Trip.Should().Be(new Trip(trip) { Ambience = ambience });
        (await server.Trips.GetTripAsync(new GetTripRequest { TripId = trip.TripId })).Trip.Should().Be(response.Trip);
    }

    [TestMethod]
    [DataRow(Backdrop.Unspecified, 60, "BACKDROP_MALFORMED", "backdrop", DisplayName = "no image")]
    [DataRow((Backdrop)999, 60, "BACKDROP_MALFORMED", "backdrop", DisplayName = "an image of a newer app")]
    [DataRow(Backdrop.City, -1, "BACKDROP_PRESENCE_OUT_OF_RANGE", "backdrop-presence")]
    [DataRow(Backdrop.City, 101, "BACKDROP_PRESENCE_OUT_OF_RANGE", "backdrop-presence")]
    public async Task ChangeTripAmbience_WrongValue_IsRefusedOnTheField(Backdrop backdrop, int presence, string reason, string field)
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();

        var call = async () => await server.Trips.ChangeTripAmbienceAsync(new ChangeTripAmbienceRequest
        {
            TripId = trip.TripId,
            Ambience = new TripAmbience { Backdrop = backdrop, Presence = presence },
        });

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, reason);
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, field);
    }

    [TestMethod]
    public async Task ChangeTripAmbience_NoAmbience_IsRefused()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();

        var call = async () => await server.Trips.ChangeTripAmbienceAsync(new ChangeTripAmbienceRequest { TripId = trip.TripId });

        await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "BACKDROP_MALFORMED");
    }

    [TestMethod]
    [DataRow(Backdrop.City)]
    [DataRow(Backdrop.Unspecified, DisplayName = "no image, which says nothing more")]
    public async Task ChangeTripAmbience_TripOfAnotherGroup_IsRefusedAsTripNotFound(Backdrop backdrop)
    {
        using var server = new TripsServer();
        var foreign = server.SeedWishOfSomeoneElse(NewId()).TripId;

        var call = async () => await server.Trips.ChangeTripAmbienceAsync(new ChangeTripAmbienceRequest
        {
            TripId = foreign,
            Ambience = new TripAmbience { Backdrop = backdrop, Presence = 60 },
        });

        await ShouldBeRefusedAsync(call, StatusCode.NotFound, "TRIP_NOT_FOUND");
    }

    [TestMethod]
    public async Task AddTravelerToTrip_DeclaredTraveler_AddsItAfterTheOthers()
    {
        using var server = new TripsServer();
        var profile = await server.CreateProfileAsync();
        var child = await server.DeclareAsync(Details("Child C"));
        var trip = await server.CreateTripAsync();

        var response = await server.Trips.AddTravelerToTripAsync(new AddTravelerToTripRequest { TripId = trip.TripId, TravelerId = child.TravelerId });

        response.Trip.TravelerIds.Should().Equal(profile.TravelerId, child.TravelerId);
    }

    [TestMethod]
    public async Task AddTravelerToTrip_MalformedTripId_IsRefusedAsTripNotFound()
    {
        using var server = new TripsServer();
        var child = await server.DeclareAsync(Details("Child C"));

        var call = async () => await server.Trips.AddTravelerToTripAsync(new AddTravelerToTripRequest { TripId = "not-a-uuid", TravelerId = child.TravelerId });

        await ShouldBeRefusedAsync(call, StatusCode.NotFound, "TRIP_NOT_FOUND");
    }

    [TestMethod]
    public async Task AddTravelerToTrip_MalformedTravelerId_IsRefusedAsTravelerNotFound()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();

        var call = async () => await server.Trips.AddTravelerToTripAsync(new AddTravelerToTripRequest { TripId = trip.TripId, TravelerId = "not-a-uuid" });

        await ShouldBeRefusedAsync(call, StatusCode.NotFound, "TRAVELER_NOT_FOUND");
    }

    [TestMethod]
    public async Task RemoveTravelerFromTrip_TravelerInTheTrip_TakesItOutAndKeepsTheOthers()
    {
        using var server = new TripsServer();
        var profile = await server.CreateProfileAsync();
        var child = await server.DeclareAsync(Details("Child C"));
        var trip = await server.CreateTripAsync();
        await server.Trips.AddTravelerToTripAsync(new AddTravelerToTripRequest { TripId = trip.TripId, TravelerId = child.TravelerId });

        var response = await server.Trips.RemoveTravelerFromTripAsync(new RemoveTravelerFromTripRequest { TripId = trip.TripId, TravelerId = child.TravelerId });

        response.Trip.TravelerIds.Should().Equal(profile.TravelerId);
        (await server.Travelers.ListMyTravelersAsync(new ListMyTravelersRequest())).Travelers.Should().Contain(child, "the traveler stays");
    }

    [TestMethod]
    public async Task DeleteTrip_ByItsCreator_RemovesItFromTheListAndKeepsItsTravelers()
    {
        using var server = new TripsServer();
        await server.CreateProfileAsync();
        var trip = await server.CreateTripAsync();

        await server.Trips.DeleteTripAsync(new DeleteTripRequest { TripId = trip.TripId });

        (await server.Trips.ListTripsAsync(new ListTripsRequest { GroupId = DevelopmentGroup })).Trips.Should().BeEmpty();
        (await server.Travelers.ListMyTravelersAsync(new ListMyTravelersRequest())).Travelers.Should().ContainSingle();
    }

    [TestMethod]
    public async Task DeleteTrip_AlreadyDeleted_IsRefusedAsTripNotFound()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        await server.Trips.DeleteTripAsync(new DeleteTripRequest { TripId = trip.TripId });

        var call = async () => await server.Trips.DeleteTripAsync(new DeleteTripRequest { TripId = trip.TripId });

        await ShouldBeRefusedAsync(call, StatusCode.NotFound, "TRIP_NOT_FOUND");
    }

    [TestMethod]
    public async Task CreateTrip_InAGroupOfSomeoneElse_IsRefusedAsNotAMember()
    {
        using var server = new TripsServer();

        var call = async () => await server.Trips.CreateTripAsync(new CreateTripRequest { TripId = NewId(), GroupId = OTHER_GROUP, Name = "Lisbon in spring" });

        await ShouldBeRefusedAsync(call, StatusCode.PermissionDenied, "NOT_A_MEMBER");
    }

    [TestMethod]
    [DataRow(OTHER_GROUP, DisplayName = "a group of someone else")]
    [DataRow("not-a-uuid", DisplayName = "not a UUID")]
    [DataRow("", DisplayName = "no group")]
    public async Task ListTrips_GroupTheCallerIsNotIn_IsRefusedAsNotAMember(string group)
    {
        using var server = new TripsServer();

        var call = async () => await server.Trips.ListTripsAsync(new ListTripsRequest { GroupId = group });

        await ShouldBeRefusedAsync(call, StatusCode.PermissionDenied, "NOT_A_MEMBER");
    }

    [TestMethod]
    public async Task CreateTrip_SentTwiceWithTheSameContent_AnswersTheSameAndCreatesOneTrip()
    {
        using var server = new TripsServer();
        var request = new CreateTripRequest { TripId = NewId(), GroupId = DevelopmentGroup, Name = "Lisbon in spring" };
        var first = await server.Trips.CreateTripAsync(request);

        var second = await server.Trips.CreateTripAsync(request);

        second.Should().Be(first);
        (await server.Trips.ListTripsAsync(new ListTripsRequest { GroupId = DevelopmentGroup })).Trips.Should().ContainSingle();
    }

    [TestMethod]
    public async Task CreateTrip_SameIdWithAnotherName_IsRefusedAsIdAlreadyUsed()
    {
        using var server = new TripsServer();
        var id = NewId();
        await server.Trips.CreateTripAsync(new CreateTripRequest { TripId = id, GroupId = DevelopmentGroup, Name = "Lisbon in spring" });

        var call = async () => await server.Trips.CreateTripAsync(new CreateTripRequest { TripId = id, GroupId = DevelopmentGroup, Name = "Weekend in Ghent" });

        await ShouldBeRefusedAsync(call, StatusCode.AlreadyExists, "ID_ALREADY_USED");
    }

    [TestMethod]
    public async Task CreateTrip_MalformedId_IsRefusedOnTheIdField()
    {
        using var server = new TripsServer();

        var call = async () => await server.Trips.CreateTripAsync(new CreateTripRequest { TripId = "not-a-uuid", GroupId = DevelopmentGroup, Name = "Lisbon in spring" });

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "ID_MALFORMED");
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "id");
    }

    #endregion Public Methods
}
