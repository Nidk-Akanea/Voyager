using AwesomeAssertions;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.GroupServer.Api;

using static Voyager.GroupServer.Tests.TripsServer;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The period and the duration of the wishes over gRPC (proto/voyager/trips/v1/wishes.proto): the call reaches its use
/// case, and the messages and the refusals say what the core did. The rules themselves are tested in Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class WishTimingGrpcServiceTests
{
    #region Fields

    // A group the caller is not a member of.
    private const string OTHER_GROUP = "01960000-0000-7000-8000-0000000000aa";

    #endregion Fields

    #region Properties

    public static IEnumerable<object?[]> Timings =>
    [
        [new WishPeriod { Year = 2027 }, new WishDuration { Kind = WishDurationKind.Weekend }],
        [new WishPeriod { Season = WishSeason.Spring }, new WishDuration { Kind = WishDurationKind.Midweek }],
        [new WishPeriod { Year = 2027, Season = WishSeason.Summer }, new WishDuration { Kind = WishDurationKind.Days, Days = 10 }],
        [new WishPeriod { Season = WishSeason.Autumn }, new WishDuration { Kind = WishDurationKind.Week }],
        [new WishPeriod { Season = WishSeason.Winter }, null],
        [new WishPeriod { Year = 2027, Month = 12 }, null],
        [new WishPeriod { Month = 7 }, null],
        [null, new WishDuration { Kind = WishDurationKind.Week }],
    ];

    public static IEnumerable<object?[]> Refused =>
    [
        [new WishPeriod(), null, "PERIOD_MALFORMED", "period"],
        [new WishPeriod { Season = WishSeason.Unspecified }, null, "PERIOD_MALFORMED", "period"],
        [new WishPeriod { Season = (WishSeason)9 }, null, "PERIOD_MALFORMED", "period"],
        [new WishPeriod { Month = 0 }, null, "PERIOD_MALFORMED", "period"],
        [new WishPeriod { Year = 0 }, null, "YEAR_OUT_OF_RANGE", "year"],
        [null, new WishDuration(), "DURATION_MALFORMED", "duration"],
        [null, new WishDuration { Kind = (WishDurationKind)9 }, "DURATION_MALFORMED", "duration"],
        [null, new WishDuration { Kind = WishDurationKind.Days }, "DURATION_MALFORMED", "duration"],
        [null, new WishDuration { Kind = WishDurationKind.Days, Days = 0 }, "DAYS_OUT_OF_RANGE", "days"],
        [null, new WishDuration { Kind = WishDurationKind.Days, Days = 400 }, "DAYS_OUT_OF_RANGE", "days"],
    ];

    #endregion Properties

    #region Public Methods

    [TestMethod]
    [DynamicData(nameof(Timings))]
    public async Task ChangeWishTiming_ThenRemoved_IsShownOnTheBoardAsSent(WishPeriod? period, WishDuration? duration)
    {
        using var server = new TripsServer();
        var (tripId, wishId) = await SeedTimeAsync(server);

        await ChangeAsync(server, wishId, period, duration);
        var wish = await WishAsync(server, tripId);
        wish.Period.Should().Be(period);
        wish.Duration.Should().Be(duration);

        await ChangeAsync(server, wishId, period: null, duration: null);
        wish = await WishAsync(server, tripId);
        wish.Period.Should().BeNull();
        wish.Duration.Should().BeNull();
    }

    [TestMethod]
    [DynamicData(nameof(Refused))]
    public async Task ChangeWishTiming_Invalid_IsRefusedOnTheField(
        WishPeriod? period,
        WishDuration? duration,
        string reason,
        string field)
    {
        using var server = new TripsServer();
        var (_, wishId) = await SeedTimeAsync(server);

        var info = await ShouldBeRefusedAsync(
            () => ChangeAsync(server, wishId, period, duration), StatusCode.InvalidArgument, reason);

        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, field);
    }

    [TestMethod]
    public async Task ChangeWishTiming_AnotherType_IsRefusedAsARuleNotMet()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = await SeedTimeAsync(server);
        await ChangeAsync(server, wishId, new WishPeriod { Month = 7 }, duration: null);

        var changed = await UpdateAsync(server, wishId, WishKind.Theme);

        changed.Period.Should().BeNull("the new type has none");
        await ShouldBeRefusedAsync(
            () => ChangeAsync(server, wishId, new WishPeriod { Month = 7 }, duration: null),
            StatusCode.FailedPrecondition,
            "CANNOT_HAVE_TIMING");
        (await WishAsync(server, tripId)).Period.Should().BeNull();
    }

    [TestMethod]
    public async Task ChangeWishTiming_WishOfAnotherGroup_IsRefusedAsWishNotFound()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(OTHER_GROUP);

        await ShouldBeRefusedAsync(
            () => ChangeAsync(server, wishId, new WishPeriod { Month = 7 }, duration: null),
            StatusCode.NotFound,
            "WISH_NOT_FOUND");
    }

    #endregion Public Methods

    #region Private Methods

    private static async Task ChangeAsync(TripsServer server, string wishId, WishPeriod? period, WishDuration? duration) =>
        await server.Wishes.ChangeWishTimingAsync(new() { WishId = wishId, Period = period, Duration = duration });

    private static async Task<(string TripId, string WishId)> SeedTimeAsync(TripsServer server)
    {
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        await UpdateAsync(server, wishId, WishKind.Time);
        return (tripId, wishId);
    }

    private static async Task<Wish> UpdateAsync(TripsServer server, string wishId, WishKind kind)
    {
        var details = new WishDetails { Text = "This summer", Kind = kind };
        return (await server.Wishes.UpdateWishAsync(new() { WishId = wishId, Details = details })).Wish;
    }

    private static async Task<Wish> WishAsync(TripsServer server, string tripId)
    {
        var board = await server.WishBoard.GetWishBoardAsync(new GetWishBoardRequest { TripId = tripId });
        return board.Columns.SelectMany(column => column.Wishes).Should().ContainSingle().Subject;
    }

    #endregion Private Methods
}
