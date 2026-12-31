using AwesomeAssertions;

using Google.Protobuf;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Tests.Support;
using Voyager.GroupServer.Api;

using static Voyager.GroupServer.Tests.TripsServer;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The travelers of the caller over gRPC (proto/voyager/trips/v1/trips.proto): each call reaches its use case, and the
/// messages and the refusals say what the core did. The rules themselves are tested in Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class TravelerGrpcServiceTests
{
    #region Public Methods

    [TestMethod]
    public async Task CreateMyProfile_FullDetailsAndAvatar_ReturnsTheProfileAsTyped()
    {
        using var server = new TripsServer();
        var id = NewId();

        var response = await server.Travelers.CreateMyProfileAsync(new CreateMyProfileRequest
        {
            TravelerId = id,
            Details = Details("Traveler A", "Trav", Date(1990, 6, 21), "Likes long walks."),
            Avatar = ByteString.CopyFrom(TestImages.Png()),
        });

        response.Traveler.Should().Be(new Traveler
        {
            TravelerId = id,
            IsProfile = true,
            IsMine = true,
            Name = "Traveler A",
            Nickname = "Trav",
            BirthDate = Date(1990, 6, 21),
            Description = "Likes long walks.",
            AvatarFormat = AvatarFormat.Png,
        });
    }

    [TestMethod]
    public async Task ListMyTravelers_ProfileAndDeclaredTraveler_ReturnsBothInOrderAsStored()
    {
        using var server = new TripsServer();
        var profile = await server.CreateProfileAsync(Details("Traveler A", "Trav", Date(1990, 6, 21), "Likes long walks."), TestImages.Png());
        var child = await server.DeclareAsync(Details("Child C", birthDate: Date(2018, 2, 28)), TestImages.WebP());

        var response = await server.Travelers.ListMyTravelersAsync(new ListMyTravelersRequest());

        response.Travelers.Should().Equal(profile, child);
        response.Travelers[0].Should().Be(new Traveler
        {
            TravelerId = profile.TravelerId,
            IsProfile = true,
            IsMine = true,
            Name = "Traveler A",
            Nickname = "Trav",
            BirthDate = Date(1990, 6, 21),
            Description = "Likes long walks.",
            AvatarFormat = AvatarFormat.Png,
        });
        response.Travelers[1].IsProfile.Should().BeFalse();
        response.Travelers[1].IsMine.Should().BeTrue();
        response.Travelers[1].AvatarFormat.Should().Be(AvatarFormat.Webp);
    }

    [TestMethod]
    public async Task DeclareTraveler_OnlyAName_LeavesNicknameDescriptionAndBirthDateEmpty()
    {
        using var server = new TripsServer();
        await server.DeclareAsync(Details("Child C"));

        var listed = (await server.Travelers.ListMyTravelersAsync(new ListMyTravelersRequest())).Travelers.Should().ContainSingle().Subject;

        listed.Name.Should().Be("Child C");
        listed.Nickname.Should().BeEmpty();
        listed.Description.Should().BeEmpty();
        listed.BirthDate.Should().BeNull();
        listed.AvatarFormat.Should().Be(AvatarFormat.Unspecified);
    }

    [TestMethod]
    public async Task GetTravelerAvatar_TravelerWithAvatar_ReturnsTheExactBytesAndTheirFormat()
    {
        using var server = new TripsServer();
        var image = TestImages.Jpeg(length: 300);
        var traveler = await server.DeclareAsync(Details("Child C"), image);

        var avatar = await server.Travelers.GetTravelerAvatarAsync(new GetTravelerAvatarRequest { TravelerId = traveler.TravelerId });

        avatar.Content.ToByteArray().Should().Equal(image);
        avatar.Format.Should().Be(AvatarFormat.Jpeg);
    }

    [TestMethod]
    public async Task GetTravelerAvatar_TravelerWithoutAvatar_IsRefusedAsAvatarNotFound()
    {
        using var server = new TripsServer();
        var traveler = await server.DeclareAsync(Details("Child C"));

        var call = async () => await server.Travelers.GetTravelerAvatarAsync(new GetTravelerAvatarRequest { TravelerId = traveler.TravelerId });

        await ShouldBeRefusedAsync(call, StatusCode.NotFound, "AVATAR_NOT_FOUND");
    }

    [TestMethod]
    public async Task GetTravelerAvatar_UnknownTraveler_IsRefusedAsTravelerNotFound()
    {
        using var server = new TripsServer();

        var call = async () => await server.Travelers.GetTravelerAvatarAsync(new GetTravelerAvatarRequest { TravelerId = NewId() });

        await ShouldBeRefusedAsync(call, StatusCode.NotFound, "TRAVELER_NOT_FOUND");
    }

    [TestMethod]
    public async Task UpdateTraveler_NewAvatar_ReplacesTheAvatar()
    {
        using var server = new TripsServer();
        var traveler = await server.DeclareAsync(Details("Child C"), TestImages.Png());
        var image = TestImages.WebP(length: 128);

        var response = await server.Travelers.UpdateTravelerAsync(new UpdateTravelerRequest
        {
            TravelerId = traveler.TravelerId,
            Details = Details("Child C"),
            NewAvatar = ByteString.CopyFrom(image),
        });

        response.Traveler.AvatarFormat.Should().Be(AvatarFormat.Webp);
        var avatar = await server.Travelers.GetTravelerAvatarAsync(new GetTravelerAvatarRequest { TravelerId = traveler.TravelerId });
        avatar.Content.ToByteArray().Should().Equal(image);
    }

    [TestMethod]
    public async Task UpdateTraveler_RemoveAvatar_TakesTheAvatarAway()
    {
        using var server = new TripsServer();
        var traveler = await server.DeclareAsync(Details("Child C"), TestImages.Png());

        var response = await server.Travelers.UpdateTravelerAsync(new UpdateTravelerRequest
        {
            TravelerId = traveler.TravelerId,
            Details = Details("Child C"),
            RemoveAvatar = true,
        });

        response.Traveler.AvatarFormat.Should().Be(AvatarFormat.Unspecified);
        var call = async () => await server.Travelers.GetTravelerAvatarAsync(new GetTravelerAvatarRequest { TravelerId = traveler.TravelerId });
        await ShouldBeRefusedAsync(call, StatusCode.NotFound, "AVATAR_NOT_FOUND");
    }

    [TestMethod]
    [DataRow(false, DisplayName = "no avatar change")]
    [DataRow(true, DisplayName = "remove_avatar set to false")]
    public async Task UpdateTraveler_NoAvatarChange_KeepsTheAvatarAndReplacesTheDetails(bool removeAvatarFalse)
    {
        using var server = new TripsServer();
        var image = TestImages.Png();
        var traveler = await server.DeclareAsync(Details("Child C", "Cee", Date(2018, 2, 28), "Allergic to nuts."), image);
        var request = new UpdateTravelerRequest { TravelerId = traveler.TravelerId, Details = Details("Child C", birthDate: Date(2018, 3, 1)) };
        if (removeAvatarFalse)
        {
            request.RemoveAvatar = false;
        }

        var response = await server.Travelers.UpdateTravelerAsync(request);

        response.Traveler.AvatarFormat.Should().Be(AvatarFormat.Png);
        response.Traveler.Nickname.Should().BeEmpty();
        response.Traveler.Description.Should().BeEmpty();
        response.Traveler.BirthDate.Should().Be(Date(2018, 3, 1));
        var avatar = await server.Travelers.GetTravelerAvatarAsync(new GetTravelerAvatarRequest { TravelerId = traveler.TravelerId });
        avatar.Content.ToByteArray().Should().Equal(image);
    }

    [TestMethod]
    public async Task CreateMyProfile_EmptyName_IsRefusedOnTheNameField()
    {
        using var server = new TripsServer();

        var call = async () => await server.Travelers.CreateMyProfileAsync(new CreateMyProfileRequest { TravelerId = NewId(), Details = Details("   ") });

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "NAME_REQUIRED");
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "name");
    }

    [TestMethod]
    public async Task CreateMyProfile_WithoutDetails_IsRefusedAsNameRequired()
    {
        using var server = new TripsServer();

        var call = async () => await server.Travelers.CreateMyProfileAsync(new CreateMyProfileRequest { TravelerId = NewId() });

        await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "NAME_REQUIRED");
    }

    [TestMethod]
    public async Task DeclareTraveler_AvatarThatIsNotAnImage_IsRefusedOnTheAvatarField()
    {
        using var server = new TripsServer();

        var call = async () => await server.DeclareAsync(Details("Child C"), TestImages.Text());

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "AVATAR_NOT_AN_IMAGE");
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "avatar");
    }

    [TestMethod]
    [DataRow("not-a-uuid", DisplayName = "not a UUID")]
    [DataRow("0196000000007000800000000000000a", DisplayName = "a UUID without hyphens")]
    public async Task CreateMyProfile_MalformedId_IsRefusedOnTheIdField(string id)
    {
        using var server = new TripsServer();

        var call = async () => await server.Travelers.CreateMyProfileAsync(new CreateMyProfileRequest { TravelerId = id, Details = Details("Traveler A") });

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "ID_MALFORMED");
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "id");
    }

    [TestMethod]
    public async Task DeclareTraveler_EmptyId_IsRefusedAsIdRequired()
    {
        using var server = new TripsServer();

        var call = async () => await server.Travelers.DeclareTravelerAsync(new DeclareTravelerRequest { TravelerId = string.Empty, Details = Details("Child C") });

        await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "ID_REQUIRED");
    }

    [TestMethod]
    [DataRow(2020, 2, 30, DisplayName = "30 February")]
    [DataRow(2019, 2, 29, DisplayName = "29 February of a common year")]
    [DataRow(2020, 0, 10, DisplayName = "month 0")]
    [DataRow(2020, 13, 10, DisplayName = "month 13")]
    [DataRow(2020, 5, 0, DisplayName = "day 0")]
    [DataRow(0, 5, 10, DisplayName = "year 0, a date without a year")]
    public async Task DeclareTraveler_BirthDateThatIsNotAFullExistingDate_IsRefusedOnTheBirthDateField(int year, int month, int day)
    {
        using var server = new TripsServer();

        var call = async () => await server.DeclareAsync(Details("Child C", birthDate: Date(year, month, day)));

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "BIRTH_DATE_MALFORMED");
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "birth-date");
    }

    [TestMethod]
    public async Task DeclareTraveler_BirthDateInTheFuture_IsRefusedOnTheBirthDateField()
    {
        using var server = new TripsServer();

        var call = async () => await server.DeclareAsync(Details("Child C", birthDate: Date(2026, 3, 16)));

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "BIRTH_DATE_IN_THE_FUTURE");
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "birth-date");
    }

    [TestMethod]
    public async Task CreateMyProfile_SentTwiceWithTheSameContent_AnswersTheSameAndCreatesOneProfile()
    {
        using var server = new TripsServer();
        var request = new CreateMyProfileRequest { TravelerId = NewId(), Details = Details("Traveler A", birthDate: Date(1990, 6, 21)) };
        var first = await server.Travelers.CreateMyProfileAsync(request);

        var second = await server.Travelers.CreateMyProfileAsync(request);

        second.Should().Be(first);
        (await server.Travelers.ListMyTravelersAsync(new ListMyTravelersRequest())).Travelers.Should().ContainSingle();
    }

    [TestMethod]
    public async Task DeclareTraveler_SameIdWithAnotherName_IsRefusedAsIdAlreadyUsed()
    {
        using var server = new TripsServer();
        var id = NewId();
        await server.Travelers.DeclareTravelerAsync(new DeclareTravelerRequest { TravelerId = id, Details = Details("Child C") });

        var call = async () => await server.Travelers.DeclareTravelerAsync(new DeclareTravelerRequest { TravelerId = id, Details = Details("Traveler B") });

        await ShouldBeRefusedAsync(call, StatusCode.AlreadyExists, "ID_ALREADY_USED");
    }

    [TestMethod]
    public async Task CreateMyProfile_SecondProfile_IsRefusedAsProfileAlreadyExists()
    {
        using var server = new TripsServer();
        await server.CreateProfileAsync();

        var call = async () => await server.CreateProfileAsync(Details("Traveler B"));

        await ShouldBeRefusedAsync(call, StatusCode.AlreadyExists, "PROFILE_ALREADY_EXISTS");
    }

    [TestMethod]
    [DataRow("not-a-uuid", DisplayName = "not a UUID")]
    [DataRow("01960000-0000-7000-8000-0000000000ff", DisplayName = "an unknown traveler")]
    public async Task UpdateTraveler_TravelerThatDoesNotExist_IsRefusedAsTravelerNotFound(string id)
    {
        using var server = new TripsServer();

        var call = async () => await server.Travelers.UpdateTravelerAsync(new UpdateTravelerRequest { TravelerId = id, Details = Details("Child C") });

        await ShouldBeRefusedAsync(call, StatusCode.NotFound, "TRAVELER_NOT_FOUND");
    }

    [TestMethod]
    public async Task DeleteTraveler_DeclaredTravelerInATrip_RemovesItFromTheListAndTheTrip()
    {
        using var server = new TripsServer();
        await server.CreateProfileAsync();
        var child = await server.DeclareAsync(Details("Child C"));
        var trip = await server.CreateTripAsync();
        await server.Trips.AddTravelerToTripAsync(new AddTravelerToTripRequest { TripId = trip.TripId, TravelerId = child.TravelerId });

        await server.Travelers.DeleteTravelerAsync(new DeleteTravelerRequest { TravelerId = child.TravelerId });

        (await server.Travelers.ListMyTravelersAsync(new ListMyTravelersRequest())).Travelers.Select(traveler => traveler.Name)
            .Should().Equal("Traveler A");
        (await server.Trips.GetTripAsync(new GetTripRequest { TripId = trip.TripId })).Trip.TravelerIds.Should().NotContain(child.TravelerId);
    }

    [TestMethod]
    public async Task DeleteTraveler_AlreadyDeleted_IsRefusedAsTravelerNotFound()
    {
        using var server = new TripsServer();
        var child = await server.DeclareAsync(Details("Child C"));
        await server.Travelers.DeleteTravelerAsync(new DeleteTravelerRequest { TravelerId = child.TravelerId });

        var call = async () => await server.Travelers.DeleteTravelerAsync(new DeleteTravelerRequest { TravelerId = child.TravelerId });

        await ShouldBeRefusedAsync(call, StatusCode.NotFound, "TRAVELER_NOT_FOUND");
    }

    [TestMethod]
    public async Task DeleteTraveler_Profile_IsRefusedAsProfileCannotBeDeleted()
    {
        using var server = new TripsServer();
        var profile = await server.CreateProfileAsync();

        var call = async () => await server.Travelers.DeleteTravelerAsync(new DeleteTravelerRequest { TravelerId = profile.TravelerId });

        await ShouldBeRefusedAsync(call, StatusCode.PermissionDenied, "PROFILE_CANNOT_BE_DELETED");
    }

    [TestMethod]
    public async Task ListTripsOfTraveler_TravelerInOneOfTwoTrips_ReturnsThatTrip()
    {
        using var server = new TripsServer();
        var child = await server.DeclareAsync(Details("Child C"));
        var withChild = await server.CreateTripAsync("Lisbon in spring");
        await server.CreateTripAsync("Weekend in Ghent");
        await server.Trips.AddTravelerToTripAsync(new AddTravelerToTripRequest { TripId = withChild.TripId, TravelerId = child.TravelerId });

        var response = await server.Travelers.ListTripsOfTravelerAsync(new ListTripsOfTravelerRequest { TravelerId = child.TravelerId });

        response.Trips.Should().ContainSingle().Which.Should().Be(new Trip
        {
            TripId = withChild.TripId,
            GroupId = DevelopmentGroup,
            Name = "Lisbon in spring",
            CreatedByMe = true,
            AgreementThreshold = 60,
            Ambience = new TripAmbience { Backdrop = Backdrop.Sea, Presence = 60 },
            TravelerIds = { child.TravelerId },
        });
    }

    #endregion Public Methods
}
