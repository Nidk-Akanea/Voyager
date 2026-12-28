using AwesomeAssertions;

using Google.Protobuf.WellKnownTypes;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.GroupServer.Api;
using Voyager.GroupServer.Authentication;

using static Voyager.GroupServer.Tests.TripsServer;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The links of the wishes over gRPC (proto/voyager/trips/v1/wish_links.proto): each call reaches its use case, and the
/// messages and the refusals say what the core did. The rules themselves are tested in Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class WishLinkGrpcServiceTests
{
    #region Fields

    private const string ADDRESS = "https://example.org/kayak";

    // A group the caller is not a member of.
    private const string OTHER_GROUP = "01960000-0000-7000-8000-0000000000aa";
    private const string UNKNOWN_ID = "01960000-0000-7000-8000-0000000000ff";

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task WholeLifeOfALink_IsShownOnTheBoard()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var linkId = NewId();

        await AddAsync(server, wishId, linkId, ADDRESS);

        var expected = new WishLink
        {
            LinkId = linkId,
            Address = ADDRESS,
            Site = "example.org",
            AddedByMe = true,
            AuthorName = DevelopmentIdentity.DISPLAY_NAME,
            AddedAt = Timestamp.FromDateTimeOffset(Now.ToDateTimeOffset()),
        };
        (await LinksAsync(server, tripId)).Should().Equal(expected);

        await CorrectAsync(server, wishId, linkId, "http://example.com", "Prices");
        (await LinksAsync(server, tripId)).Should().Equal(
            new WishLink(expected) { Address = "http://example.com", Site = "example.com", Name = "Prices" });

        await RemoveAsync(server, wishId, linkId);
        (await LinksAsync(server, tripId)).Should().BeEmpty();
    }

    [TestMethod]
    [DataRow("", "", "ADDRESS_REQUIRED", "address")]
    [DataRow("exemple", "", "ADDRESS_MALFORMED", "address")]
    [DataRow("file:///C:/notes.txt", "", "ADDRESS_MALFORMED", "address")]
    [DataRow("javascript:alert(1)", "", "ADDRESS_MALFORMED", "address")]
    [DataRow("https://member:secret@example.org", "", "ADDRESS_HAS_CREDENTIALS", "address")]
    [DataRow(
        ADDRESS,
        "A name of more than one hundred characters, which says at length what the page holds, and then a bit more",
        "LINK_NAME_TOO_LONG",
        "link-name")]
    public async Task AddWishLink_InvalidText_IsRefusedOnTheField(string address, string name, string reason, string field)
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        var call = async () => await AddAsync(server, wishId, NewId(), address, name);

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, reason);
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, field);
    }

    [TestMethod]
    [DataRow("", "ID_REQUIRED")]
    [DataRow("not-a-uuid", "ID_MALFORMED")]
    public async Task AddWishLink_InvalidIdentifier_IsRefused(string id, string reason)
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        await ShouldBeRefusedAsync(() => AddAsync(server, wishId, id, ADDRESS), StatusCode.InvalidArgument, reason);
    }

    [TestMethod]
    public async Task AddWishLink_EleventhLink_IsRefusedAsARuleNotMet()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        for (var count = 0; count < 10; count++)
        {
            await AddAsync(server, wishId, NewId(), ADDRESS);
        }

        await ShouldBeRefusedAsync(
            () => AddAsync(server, wishId, NewId(), ADDRESS), StatusCode.FailedPrecondition, "TOO_MANY_LINKS");
    }

    [TestMethod]
    [DataRow(UNKNOWN_ID)]
    [DataRow("not-a-uuid")]
    public async Task Changes_UnknownLink_AreRefusedAsLinkNotFound(string linkId)
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        await ShouldBeRefusedAsync(
            () => CorrectAsync(server, wishId, linkId, ADDRESS, ""), StatusCode.NotFound, "LINK_NOT_FOUND");
        await ShouldBeRefusedAsync(() => RemoveAsync(server, wishId, linkId), StatusCode.NotFound, "LINK_NOT_FOUND");
    }

    [TestMethod]
    [DataRow("another group", DisplayName = "a wish of another group")]
    [DataRow("not-a-uuid", DisplayName = "not a UUID")]
    [DataRow(UNKNOWN_ID, DisplayName = "an unknown wish")]
    public async Task EveryCall_WishTheCallerDoesNotSee_IsRefusedAsWishNotFound(string id)
    {
        using var server = new TripsServer();
        var foreign = server.SeedWishOfSomeoneElse(OTHER_GROUP).WishId;
        var wishId = id == "another group" ? foreign : id;

        Func<Task>[] calls =
        [
            () => AddAsync(server, wishId, NewId(), ADDRESS),
            () => CorrectAsync(server, wishId, NewId(), ADDRESS, ""),
            () => RemoveAsync(server, wishId, NewId()),
        ];
        foreach (var call in calls)
        {
            await ShouldBeRefusedAsync(call, StatusCode.NotFound, "WISH_NOT_FOUND");
        }
    }

    #endregion Public Methods

    #region Private Methods

    private static async Task AddAsync(TripsServer server, string wishId, string linkId, string address, string name = "") =>
        await server.WishLinks.AddWishLinkAsync(new() { WishId = wishId, LinkId = linkId, Address = address, Name = name });

    private static async Task CorrectAsync(TripsServer server, string wishId, string linkId, string address, string name) =>
        await server.WishLinks.CorrectWishLinkAsync(new() { WishId = wishId, LinkId = linkId, Address = address, Name = name });

    private static async Task<IReadOnlyList<WishLink>> LinksAsync(TripsServer server, string tripId)
    {
        var board = await server.WishBoard.GetWishBoardAsync(new GetWishBoardRequest { TripId = tripId });
        return board.Columns.SelectMany(column => column.Wishes).Should().ContainSingle().Subject.Links;
    }

    private static async Task RemoveAsync(TripsServer server, string wishId, string linkId) =>
        await server.WishLinks.RemoveWishLinkAsync(new() { WishId = wishId, LinkId = linkId });

    #endregion Private Methods
}
