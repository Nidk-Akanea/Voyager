using AwesomeAssertions;

using Google.Type;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.GroupServer.Api;

using static Voyager.GroupServer.Tests.TripsServer;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The position of the wishes over gRPC (proto/voyager/trips/v1/wishes.proto): each call reaches its use case, and the
/// messages and the refusals say what the core did. The rules themselves are tested in Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class WishPositionGrpcServiceTests
{
    #region Fields

    private const string COORDINATES = "47.5622, -2.837112";

    // A group the caller is not a member of.
    private const string OTHER_GROUP = "01960000-0000-7000-8000-0000000000aa";

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task Position_GivenThenRemoved_IsShownOnTheBoardToTheLastDecimal()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        (await PositionAsync(server, tripId)).Should().BeNull();

        await GiveAsync(server, wishId, COORDINATES);
        (await PositionAsync(server, tripId)).Should().Be(new LatLng { Latitude = 47.5622, Longitude = -2.837112 });

        await RemoveAsync(server, wishId);
        (await PositionAsync(server, tripId)).Should().BeNull();
    }

    [TestMethod]
    public async Task Position_ZeroAndZero_IsAPosition()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        await GiveAsync(server, wishId, "0, 0");

        (await PositionAsync(server, tripId)).Should().Be(new LatLng());
    }

    [TestMethod]
    [DataRow("", "COORDINATES_REQUIRED")]
    [DataRow("near Vannes", "COORDINATES_MALFORMED")]
    [DataRow("95, 10", "COORDINATES_OUT_OF_RANGE")]
    public async Task GiveWishPosition_InvalidCoordinates_IsRefusedOnTheField(string coordinates, string reason)
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        var info = await ShouldBeRefusedAsync(
            () => GiveAsync(server, wishId, coordinates), StatusCode.InvalidArgument, reason);

        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "coordinates");
    }

    [TestMethod]
    public async Task GiveWishPosition_TypeWithoutPosition_IsRefusedAsARuleNotMet()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        await GiveAsync(server, wishId, COORDINATES);

        var details = new WishDetails { Text = "Night train", Kind = WishKind.Transport };
        var changed = await server.Wishes.UpdateWishAsync(new() { WishId = wishId, Details = details });

        changed.Wish.Position.Should().BeNull("the new type has none");
        await ShouldBeRefusedAsync(
            () => GiveAsync(server, wishId, COORDINATES), StatusCode.FailedPrecondition, "CANNOT_HAVE_POSITION");
        (await PositionAsync(server, tripId)).Should().BeNull();
    }

    [TestMethod]
    public async Task EveryCall_WishOfAnotherGroup_IsRefusedAsWishNotFound()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(OTHER_GROUP);

        await ShouldBeRefusedAsync(() => GiveAsync(server, wishId, COORDINATES), StatusCode.NotFound, "WISH_NOT_FOUND");
        await ShouldBeRefusedAsync(() => RemoveAsync(server, wishId), StatusCode.NotFound, "WISH_NOT_FOUND");
    }

    #endregion Public Methods

    #region Private Methods

    private static async Task GiveAsync(TripsServer server, string wishId, string coordinates) =>
        await server.Wishes.GiveWishPositionAsync(new() { WishId = wishId, Coordinates = coordinates });

    private static async Task<LatLng?> PositionAsync(TripsServer server, string tripId)
    {
        var board = await server.WishBoard.GetWishBoardAsync(new GetWishBoardRequest { TripId = tripId });
        return board.Columns.SelectMany(column => column.Wishes).Should().ContainSingle().Subject.Position;
    }

    private static async Task RemoveAsync(TripsServer server, string wishId) =>
        await server.Wishes.RemoveWishPositionAsync(new() { WishId = wishId });

    #endregion Private Methods
}
