using AwesomeAssertions;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.GroupServer.Api;
using Voyager.GroupServer.Authentication;

using static Voyager.GroupServer.Tests.TripsServer;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The board of the wishes over gRPC (proto/voyager/trips/v1/wish_board.proto): each call reaches its use case, and the
/// messages and the refusals say what the core did. The rules themselves are tested in Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class WishBoardGrpcServiceTests
{
    #region Fields

    // A group the caller is not a member of.
    private const string OTHER_GROUP = "01960000-0000-7000-8000-0000000000aa";
    private const string UNKNOWN_ID = "01960000-0000-7000-8000-0000000000ff";

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task GetWishBoard_TripWithoutWishes_HasTheFourColumnsInOrder()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();

        var columns = await BoardAsync(server, trip.TripId);

        columns.Select(column => column.Status)
            .Should().Equal(WishStatus.New, WishStatus.ToWorkOn, WishStatus.Selected, WishStatus.Rejected);
        columns.Should().OnlyContain(column => column.Wishes.Count == 0);
        columns.Select(column => column.NextStatuses.ToArray()).Should().BeEquivalentTo<WishStatus[]>(
            [[WishStatus.ToWorkOn], [WishStatus.Selected, WishStatus.Rejected], [WishStatus.ToWorkOn], [WishStatus.ToWorkOn]],
            options => options.WithStrictOrdering());
    }

    [TestMethod]
    public async Task GetWishBoard_WishesWithOpinions_AreOrderedByScore()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        await AddAsync(server, trip, "Sailing");
        var kayak = await AddAsync(server, trip, "Kayak");
        await GiveAsync(server, kayak, WishOpinionLevel.LoveIt);

        var column = (await BoardAsync(server, trip.TripId))[0];

        column.Wishes.Select(wish => (wish.Text, wish.Score)).Should().Equal(("Kayak", 3), ("Sailing", 0));
    }

    [TestMethod]
    [DataRow(WishStatus.New)]
    [DataRow(WishStatus.ToWorkOn)]
    [DataRow(WishStatus.Selected)]
    [DataRow(WishStatus.Rejected)]
    public async Task ChangeWishStatus_EachStatus_PutsTheWishInItsColumn(WishStatus status)
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var kayak = await AddAsync(server, trip, "Kayak");

        if (status is WishStatus.Selected or WishStatus.Rejected)
        {
            await ChangeAsync(server, kayak, WishStatus.ToWorkOn);
        }

        await ChangeAsync(server, kayak, status, confirmed: true);

        var column = (await BoardAsync(server, trip.TripId)).Should().ContainSingle(column => column.Wishes.Count == 1).Subject;
        column.Status.Should().Be(status);
        column.Wishes[0].Status.Should().Be(status);
    }

    [TestMethod]
    public async Task ChangeWishStatus_NewWishToSelected_IsRefusedAsARuleNotMet()
    {
        using var server = new TripsServer();
        var kayak = await AddAsync(server, await server.CreateTripAsync(), "Kayak");

        var call = async () => await ChangeAsync(server, kayak, WishStatus.Selected);

        await ShouldBeRefusedAsync(call, StatusCode.FailedPrecondition, "STATUS_CHANGE_NOT_ALLOWED");
    }

    [TestMethod]
    [DataRow(WishStatus.Unspecified, DisplayName = "no status")]
    [DataRow((WishStatus)42, DisplayName = "a status the server does not know")]
    public async Task ChangeWishStatus_InvalidStatus_IsRefusedOnTheField(WishStatus status)
    {
        using var server = new TripsServer();
        var kayak = await AddAsync(server, await server.CreateTripAsync(), "Kayak");

        var call = async () => await ChangeAsync(server, kayak, status);

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "STATUS_MALFORMED");
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "status");
    }

    [TestMethod]
    public async Task ChangeWishStatus_RejectTheMustHaveOfAnotherMember_IsRefusedUntilConfirmed()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup, isMustHave: true);
        await server.WishBoard.ChangeWishStatusAsync(new ChangeWishStatusRequest { WishId = wishId, Status = WishStatus.ToWorkOn });
        var reject = new ChangeWishStatusRequest { WishId = wishId, Status = WishStatus.Rejected };

        var call = async () => await server.WishBoard.ChangeWishStatusAsync(reject);
        var info = await ShouldBeRefusedAsync(call, StatusCode.FailedPrecondition, "REJECTION_NOT_CONFIRMED");
        info.Metadata.Should().BeEmpty("no field of the request is wrong");

        await server.WishBoard.ChangeWishStatusAsync(new ChangeWishStatusRequest(reject) { Confirmed = true });
        (await BoardAsync(server, tripId))[^1].Wishes.Should().ContainSingle();
    }

    [TestMethod]
    public async Task ChangeWishStatus_SelectAWishThatIsNotReady_IsRefusedUntilConfirmed()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var kayak = await AddAsync(server, trip, "Kayak");
        await ChangeAsync(server, kayak, WishStatus.ToWorkOn);

        var call = async () => await ChangeAsync(server, kayak, WishStatus.Selected);
        var info = await ShouldBeRefusedAsync(call, StatusCode.FailedPrecondition, "SELECTION_NOT_CONFIRMED");
        info.Metadata.Should().BeEmpty("no field of the request is wrong");

        await ChangeAsync(server, kayak, WishStatus.Selected, confirmed: true);
        (await BoardAsync(server, trip.TripId))[2].Wishes.Should().ContainSingle();
    }

    [TestMethod]
    public async Task GetWishBoard_WishTheGroupAgreesOn_IsReadyAndSelectedAtOnce()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var kayak = await AddAsync(server, trip, "Kayak");
        await ChangeAsync(server, kayak, WishStatus.ToWorkOn);
        await GiveAsync(server, kayak, WishOpinionLevel.LoveIt);

        // The development group has one member, the caller.
        var shown = (await BoardAsync(server, trip.TripId))[1].Wishes.Should().ContainSingle().Subject;
        shown.Agreement.Should().Be(new WishAgreement
        {
            AgreeingMembers = 1,
            Members = 1,
            Threshold = 60,
            IsReached = true,
            ByMember = { new MemberAgreement { IsMe = true, MemberName = DevelopmentIdentity.DISPLAY_NAME, Agrees = true } },
        });
        shown.IsReadyToSelect.Should().BeTrue();

        await ChangeAsync(server, kayak, WishStatus.Selected);
        (await BoardAsync(server, trip.TripId))[2].Wishes.Should().ContainSingle().Which.IsReadyToSelect.Should().BeFalse();
    }

    [TestMethod]
    [DataRow(WishOpinionLevel.NotForMe, 0)]
    [DataRow(WishOpinionLevel.YesBut, 1)]
    [DataRow(WishOpinionLevel.FineByMe, 2)]
    [DataRow(WishOpinionLevel.LoveIt, 3)]
    [DataRow(WishOpinionLevel.MustHave, 4)]
    public async Task GiveWishOpinion_EachLevel_IsShownWithItsCommentItsMemberAndItsPoints(WishOpinionLevel level, int score)
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var kayak = await AddAsync(server, trip, "Kayak");

        await GiveAsync(server, kayak, level, "Not in the morning");

        var wish = (await BoardAsync(server, trip.TripId))[0].Wishes.Should().ContainSingle().Subject;
        wish.Score.Should().Be(score);
        wish.Opinions.Should().Equal(new WishOpinion
        {
            Level = level,
            Comment = "Not in the morning",
            GivenByMe = true,
            MemberName = DevelopmentIdentity.DISPLAY_NAME,
        });
    }

    [TestMethod]
    public async Task GiveWishOpinion_AfterAnotherMember_KeepsBothAndSaysWhichIsMine()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup, isMustHave: true);

        await server.WishBoard.GiveWishOpinionAsync(new GiveWishOpinionRequest { WishId = wishId, Level = WishOpinionLevel.FineByMe });

        var wish = (await BoardAsync(server, tripId))[0].Wishes.Should().ContainSingle().Subject;
        wish.Score.Should().Be(6);

        // The development server knows no other account than the caller's: the other member has no name yet.
        wish.Opinions.Select(opinion => (opinion.Level, opinion.GivenByMe, opinion.MemberName)).Should().Equal(
            (WishOpinionLevel.MustHave, false, string.Empty),
            (WishOpinionLevel.FineByMe, true, DevelopmentIdentity.DISPLAY_NAME));
    }

    [TestMethod]
    [DataRow(WishOpinionLevel.Unspecified, 0, "OPINION_MALFORMED", "opinion", DisplayName = "no opinion")]
    [DataRow((WishOpinionLevel)42, 0, "OPINION_MALFORMED", "opinion", DisplayName = "an opinion the server does not know")]
    [DataRow(WishOpinionLevel.YesBut, 0, "COMMENT_REQUIRED", "comment", DisplayName = "a condition that is missing")]
    [DataRow(WishOpinionLevel.LoveIt, 201, "COMMENT_TOO_LONG", "comment", DisplayName = "a comment too long")]
    public async Task GiveWishOpinion_Invalid_IsRefusedOnTheField(WishOpinionLevel level, int commentLength, string reason, string field)
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var kayak = await AddAsync(server, trip, "Kayak");

        var call = async () => await GiveAsync(server, kayak, level, new string('a', commentLength));

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, reason);
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, field);
        (await BoardAsync(server, trip.TripId))[0].Wishes[0].Opinions.Should().BeEmpty();
    }

    [TestMethod]
    public async Task GiveWishOpinion_FourthMustHave_IsRefusedAsARuleNotMet()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        foreach (var text in new[] { "Kayak", "Sailing", "Lighthouse" })
        {
            await GiveAsync(server, await AddAsync(server, trip, text), WishOpinionLevel.MustHave);
        }

        var fourth = await AddAsync(server, trip, "Tram 28");

        var call = async () => await GiveAsync(server, fourth, WishOpinionLevel.MustHave);

        var info = await ShouldBeRefusedAsync(call, StatusCode.FailedPrecondition, "TOO_MANY_MUST_HAVES");
        info.Metadata.Should().BeEmpty("no field of the request is wrong");
    }

    [TestMethod]
    public async Task WithdrawWishOpinion_MyOpinion_IsNoLongerThere()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var kayak = await AddAsync(server, trip, "Kayak");
        await GiveAsync(server, kayak, WishOpinionLevel.LoveIt);

        await server.WishBoard.WithdrawWishOpinionAsync(new WithdrawWishOpinionRequest { WishId = kayak.WishId });

        kayak.HasIsReadyToSelect.Should().BeFalse("only the board says how far the group agrees");
        var expected = new Wish(kayak)
        {
            Agreement = new WishAgreement
            {
                Members = 1,
                Threshold = 60,
                ByMember = { new MemberAgreement { IsMe = true, MemberName = DevelopmentIdentity.DISPLAY_NAME } },
            },
            IsReadyToSelect = false,
        };
        (await BoardAsync(server, trip.TripId))[0].Wishes.Should().Equal(expected);
    }

    [TestMethod]
    [DataRow("another group", DisplayName = "a trip of another group")]
    [DataRow("not-a-uuid", DisplayName = "not a UUID")]
    [DataRow(UNKNOWN_ID, DisplayName = "an unknown trip")]
    public async Task GetWishBoard_TripTheCallerDoesNotSee_IsRefusedAsTripNotFound(string id)
    {
        using var server = new TripsServer();
        var foreign = server.SeedWishOfSomeoneElse(OTHER_GROUP).TripId;

        var call = async () => await BoardAsync(server, id == "another group" ? foreign : id);

        await ShouldBeRefusedAsync(call, StatusCode.NotFound, "TRIP_NOT_FOUND");
    }

    [TestMethod]
    [DataRow("another group", DisplayName = "a wish of another group")]
    [DataRow("not-a-uuid", DisplayName = "not a UUID")]
    [DataRow(UNKNOWN_ID, DisplayName = "an unknown wish")]
    public async Task Changes_WishTheCallerDoesNotSee_AreAllRefusedAsWishNotFound(string id)
    {
        using var server = new TripsServer();
        var foreign = server.SeedWishOfSomeoneElse(OTHER_GROUP, isMustHave: true).WishId;
        var wish = new Wish { WishId = id == "another group" ? foreign : id };
        Func<Task>[] changes =
        [
            async () => await ChangeAsync(server, wish, WishStatus.Rejected),
            async () => await GiveAsync(server, wish, WishOpinionLevel.LoveIt),
            async () => await server.WishBoard.WithdrawWishOpinionAsync(new WithdrawWishOpinionRequest { WishId = wish.WishId }),
        ];

        foreach (var change in changes)
        {
            await ShouldBeRefusedAsync(change, StatusCode.NotFound, "WISH_NOT_FOUND");
        }
    }

    #endregion Public Methods

    #region Private Methods

    private static async Task<Wish> AddAsync(TripsServer server, Trip trip, string text) =>
        (await server.Wishes.AddWishAsync(new AddWishRequest
        {
            WishId = NewId(),
            TripId = trip.TripId,
            Details = new WishDetails { Text = text, Kind = WishKind.Activity },
        })).Wish;

    private static async Task<IReadOnlyList<WishColumn>> BoardAsync(TripsServer server, string tripId) =>
        (await server.WishBoard.GetWishBoardAsync(new GetWishBoardRequest { TripId = tripId })).Columns;

    private static async Task ChangeAsync(TripsServer server, Wish wish, WishStatus status, bool confirmed = false) =>
        await server.WishBoard.ChangeWishStatusAsync(
            new ChangeWishStatusRequest { WishId = wish.WishId, Status = status, Confirmed = confirmed });

    private static async Task GiveAsync(TripsServer server, Wish wish, WishOpinionLevel level, string comment = "") =>
        await server.WishBoard.GiveWishOpinionAsync(new GiveWishOpinionRequest { WishId = wish.WishId, Level = level, Comment = comment });

    #endregion Private Methods
}
