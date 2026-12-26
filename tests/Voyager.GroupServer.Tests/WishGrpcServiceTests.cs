using AwesomeAssertions;

using Google.Protobuf.WellKnownTypes;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.GroupServer.Api;
using Voyager.GroupServer.Authentication;

using static Voyager.GroupServer.Tests.TripsServer;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The wishes of a trip over gRPC (proto/voyager/trips/v1/wishes.proto): each call reaches its use case, and the messages
/// and the refusals say what the core did. The rules themselves are tested in Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class WishGrpcServiceTests
{
    #region Fields

    // A group the caller is not a member of.
    private const string OTHER_GROUP = "01960000-0000-7000-8000-0000000000aa";
    private const string UNKNOWN_ID = "01960000-0000-7000-8000-0000000000ff";

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task AddWish_InATripOfTheGroup_ReturnsTheWishNotedByTheCaller()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var id = NewId();

        var response = await server.Wishes.AddWishAsync(new AddWishRequest
        {
            WishId = id,
            TripId = trip.TripId,
            Details = Wished("Tram 28", WishKind.Activity, "Early\nin the morning"),
        });

        response.Wish.Should().Be(new Wish
        {
            WishId = id,
            TripId = trip.TripId,
            Text = "Tram 28",
            Note = "Early\nin the morning",
            Kind = WishKind.Activity,
            NotedByMe = true,
            AuthorName = DevelopmentIdentity.DISPLAY_NAME,
            NotedAt = Timestamp.FromDateTimeOffset(Now.ToDateTimeOffset()),
            Status = WishStatus.New,
        });
    }

    [TestMethod]
    [DataRow(WishKind.Unspecified)]
    [DataRow(WishKind.Theme)]
    [DataRow(WishKind.Destination)]
    [DataRow(WishKind.Activity)]
    [DataRow(WishKind.Time)]
    [DataRow(WishKind.Transport)]
    [DataRow(WishKind.Lodging)]
    public async Task AddWish_EachType_IsKept(WishKind kind)
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();

        await AddAsync(server, trip, "Lisbon", kind);

        (await ListAsync(server, trip.TripId)).Should().ContainSingle().Which.Kind.Should().Be(kind);
    }

    [TestMethod]
    public async Task AddWish_SentTwiceWithTheSameContent_AnswersTheSameAndNotesOneWish()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var request = new AddWishRequest { WishId = NewId(), TripId = trip.TripId, Details = Wished("Lisbon") };

        var first = await server.Wishes.AddWishAsync(request);
        var second = await server.Wishes.AddWishAsync(request);

        second.Should().Be(first);
        (await ListAsync(server, trip.TripId)).Should().ContainSingle();
    }

    [TestMethod]
    public async Task AddWish_SameIdWithAnotherText_IsRefusedAsIdAlreadyUsed()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var wish = await AddAsync(server, trip, "Lisbon");

        var call = async () => await server.Wishes.AddWishAsync(
            new AddWishRequest { WishId = wish.WishId, TripId = trip.TripId, Details = Wished("Porto") });

        await ShouldBeRefusedAsync(call, StatusCode.AlreadyExists, "ID_ALREADY_USED");
    }

    [TestMethod]
    [DataRow("", 0, WishKind.Theme, "TEXT_REQUIRED", "text", DisplayName = "no text")]
    [DataRow("Lisbon", 1001, WishKind.Theme, "NOTE_TOO_LONG", "note", DisplayName = "a note too long")]
    [DataRow("Lisbon", 0, (WishKind)42, "KIND_MALFORMED", "kind", DisplayName = "a type the server does not know")]
    public async Task AddWish_InvalidDetails_IsRefusedOnTheField(string text, int noteLength, WishKind kind, string reason, string field)
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var details = Wished(text, kind, new string('a', noteLength));

        var call = async () => await server.Wishes.AddWishAsync(
            new AddWishRequest { WishId = NewId(), TripId = trip.TripId, Details = details });

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, reason);
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, field);
        (await ListAsync(server, trip.TripId)).Should().BeEmpty();
    }

    [TestMethod]
    public async Task AddWish_WithoutDetails_IsRefusedAsTextRequired()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();

        var call = async () => await server.Wishes.AddWishAsync(new AddWishRequest { WishId = NewId(), TripId = trip.TripId });

        await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "TEXT_REQUIRED");
    }

    [TestMethod]
    [DataRow("not-a-uuid", "ID_MALFORMED")]
    [DataRow("", "ID_REQUIRED")]
    public async Task AddWish_WithoutAUuid_IsRefusedOnTheIdField(string id, string reason)
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();

        var call = async () => await server.Wishes.AddWishAsync(
            new AddWishRequest { WishId = id, TripId = trip.TripId, Details = Wished("Lisbon") });

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, reason);
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "id");
    }

    [TestMethod]
    public async Task ListWishes_AttachedWishes_FollowTheirDestination()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var lisbon = await AddAsync(server, trip, "Lisbon", WishKind.Destination);
        await AddAsync(server, trip, "Rather nature", WishKind.Theme);
        var tram = await AddAsync(server, trip, "Tram 28", WishKind.Activity);

        await server.Wishes.AttachWishAsync(new AttachWishRequest { WishId = tram.WishId, DestinationId = lisbon.WishId });

        var wishes = await ListAsync(server, trip.TripId);
        wishes.Select(wish => wish.Text).Should().Equal("Lisbon", "Tram 28", "Rather nature");
        wishes[1].DestinationId.Should().Be(lisbon.WishId);
    }

    [TestMethod]
    public async Task ListWishes_WishOfAFormerMember_HasNoAuthorNameAndIsNotMine()
    {
        using var server = new TripsServer();
        var (tripId, _) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        var wish = (await ListAsync(server, tripId)).Should().ContainSingle().Subject;

        wish.NotedByMe.Should().BeFalse();
        wish.AuthorName.Should().BeEmpty();
    }

    [TestMethod]
    public async Task UpdateWish_NewDetails_ReturnsAndKeepsTheChangedWish()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var wish = await AddAsync(server, trip, "Lisbon");

        var response = await server.Wishes.UpdateWishAsync(
            new UpdateWishRequest { WishId = wish.WishId, Details = Wished("Lisboa", WishKind.Destination, "In July") });

        response.Wish.Should().Be(new Wish(wish) { Text = "Lisboa", Kind = WishKind.Destination, Note = "In July" });
        (await ListAsync(server, trip.TripId)).Should().Equal(response.Wish);
    }

    [TestMethod]
    public async Task MoveWish_ToTheFirstPlace_ChangesTheOrder()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        await AddAsync(server, trip, "Kayak");
        await AddAsync(server, trip, "Rather nature");
        var gulf = await AddAsync(server, trip, "Gulf");

        await server.Wishes.MoveWishAsync(new MoveWishRequest { WishId = gulf.WishId, Position = 0 });

        (await ListAsync(server, trip.TripId)).Select(wish => wish.Text).Should().Equal("Gulf", "Kayak", "Rather nature");
    }

    [TestMethod]
    public async Task MoveWish_BeforeTheFirstPlace_IsRefusedOnThePositionField()
    {
        using var server = new TripsServer();
        var wish = await AddAsync(server, await server.CreateTripAsync(), "Kayak");

        var call = async () => await server.Wishes.MoveWishAsync(new MoveWishRequest { WishId = wish.WishId, Position = -1 });

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "POSITION_MALFORMED");
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "position");
    }

    [TestMethod]
    [DataRow(WishKind.Activity, WishKind.Theme, "NOT_A_DESTINATION")]
    [DataRow(WishKind.Destination, WishKind.Destination, "CANNOT_BE_ATTACHED")]
    public async Task AttachWish_TypesThatDoNotAllowIt_IsRefusedAsARuleNotMet(WishKind kind, WishKind targetKind, string reason)
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var wish = await AddAsync(server, trip, "Wish", kind);
        var target = await AddAsync(server, trip, "Target", targetKind);

        var call = async () => await server.Wishes.AttachWishAsync(new AttachWishRequest { WishId = wish.WishId, DestinationId = target.WishId });

        var info = await ShouldBeRefusedAsync(call, StatusCode.FailedPrecondition, reason);
        info.Metadata.Should().BeEmpty("no field of the request is wrong");
    }

    [TestMethod]
    [DataRow("not-a-uuid", DisplayName = "not a UUID")]
    [DataRow(UNKNOWN_ID, DisplayName = "an unknown destination")]
    public async Task AttachWish_DestinationThatDoesNotExist_IsRefusedAsDestinationNotFound(string destination)
    {
        using var server = new TripsServer();
        var wish = await AddAsync(server, await server.CreateTripAsync(), "Kayak", WishKind.Activity);

        var call = async () => await server.Wishes.AttachWishAsync(new AttachWishRequest { WishId = wish.WishId, DestinationId = destination });

        await ShouldBeRefusedAsync(call, StatusCode.NotFound, "DESTINATION_NOT_FOUND");
    }

    [TestMethod]
    public async Task DetachWish_AttachedWish_GoesBackToTheMainList()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var lisbon = await AddAsync(server, trip, "Lisbon", WishKind.Destination);
        var tram = await AddAsync(server, trip, "Tram 28", WishKind.Activity);
        await AddAsync(server, trip, "Rather nature", WishKind.Theme);
        await server.Wishes.AttachWishAsync(new AttachWishRequest { WishId = tram.WishId, DestinationId = lisbon.WishId });

        await server.Wishes.DetachWishAsync(new DetachWishRequest { WishId = tram.WishId });

        var wishes = await ListAsync(server, trip.TripId);
        wishes.Select(wish => wish.Text).Should().Equal("Lisbon", "Rather nature", "Tram 28");
        wishes.Should().OnlyContain(wish => wish.DestinationId.Length == 0);
    }

    [TestMethod]
    public async Task DeleteWish_Twice_RemovesItThenIsRefusedAsWishNotFound()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var wish = await AddAsync(server, trip, "Kayak");
        await server.Wishes.DeleteWishAsync(new DeleteWishRequest { WishId = wish.WishId });

        var again = async () => await server.Wishes.DeleteWishAsync(new DeleteWishRequest { WishId = wish.WishId });

        await ShouldBeRefusedAsync(again, StatusCode.NotFound, "WISH_NOT_FOUND");
        (await ListAsync(server, trip.TripId)).Should().BeEmpty();
    }

    [TestMethod]
    public async Task ListAndAdd_TripOfAnotherGroup_AreRefusedAsTripNotFound()
    {
        using var server = new TripsServer();
        var (tripId, _) = server.SeedWishOfSomeoneElse(OTHER_GROUP);

        var list = async () => await server.Wishes.ListWishesAsync(new ListWishesRequest { TripId = tripId });
        var add = async () => await server.Wishes.AddWishAsync(
            new AddWishRequest { WishId = NewId(), TripId = tripId, Details = Wished("Lisbon") });

        await ShouldBeRefusedAsync(list, StatusCode.NotFound, "TRIP_NOT_FOUND");
        await ShouldBeRefusedAsync(add, StatusCode.NotFound, "TRIP_NOT_FOUND");
    }

    [TestMethod]
    [DataRow("another group", DisplayName = "a wish of another group")]
    [DataRow("not-a-uuid", DisplayName = "not a UUID")]
    [DataRow(UNKNOWN_ID, DisplayName = "an unknown wish")]
    public async Task Changes_WishTheCallerDoesNotSee_AreAllRefusedAsWishNotFound(string id)
    {
        using var server = new TripsServer();
        var foreign = server.SeedWishOfSomeoneElse(OTHER_GROUP).WishId;
        var wishId = id == "another group" ? foreign : id;
        Func<Task>[] changes =
        [
            async () => await server.Wishes.UpdateWishAsync(new UpdateWishRequest { WishId = wishId, Details = Wished("Lisbon") }),
            async () => await server.Wishes.MoveWishAsync(new MoveWishRequest { WishId = wishId }),
            async () => await server.Wishes.AttachWishAsync(new AttachWishRequest { WishId = wishId, DestinationId = UNKNOWN_ID }),
            async () => await server.Wishes.DetachWishAsync(new DetachWishRequest { WishId = wishId }),
            async () => await server.Wishes.DeleteWishAsync(new DeleteWishRequest { WishId = wishId }),
        ];

        foreach (var change in changes)
        {
            await ShouldBeRefusedAsync(change, StatusCode.NotFound, "WISH_NOT_FOUND");
        }
    }

    #endregion Public Methods

    #region Private Methods

    private static async Task<Wish> AddAsync(TripsServer server, Trip trip, string text, WishKind kind = WishKind.Unspecified) =>
        (await server.Wishes.AddWishAsync(new AddWishRequest { WishId = NewId(), TripId = trip.TripId, Details = Wished(text, kind) })).Wish;

    private static async Task<IReadOnlyList<Wish>> ListAsync(TripsServer server, string tripId) =>
        (await server.Wishes.ListWishesAsync(new ListWishesRequest { TripId = tripId })).Wishes;

    private static WishDetails Wished(string text, WishKind kind = WishKind.Unspecified, string note = "") =>
        new() { Text = text, Kind = kind, Note = note };

    #endregion Private Methods
}
