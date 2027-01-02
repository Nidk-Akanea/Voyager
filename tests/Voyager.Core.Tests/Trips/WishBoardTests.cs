using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class WishBoardTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public void Arrange_NoWish_HasTheFourColumnsEmpty()
    {
        var board = Arrange([]);

        board.Select(column => column.Status)
            .Should().Equal(WishStatus.New, WishStatus.ToWorkOn, WishStatus.Selected, WishStatus.Rejected);
        board.Should().OnlyContain(column => column.Wishes.Count == 0);
    }

    [TestMethod]
    public void Arrange_EveryStatus_HasItsColumn()
    {
        var board = Arrange(Enum.GetValues<WishStatus>().Select(status => NewWish(status.ToString(), status: status)));

        board.Should().HaveCount(Enum.GetValues<WishStatus>().Length)
            .And.OnlyContain(column => column.Wishes.Single().Wish.Text == column.Status.ToString())
            .And.OnlyContain(column => column.NextStatuses.SequenceEqual(column.Wishes[0].Wish.Standing.NextStatuses));
    }

    [TestMethod]
    public void Arrange_InAColumn_HighestScoreFirstThenTheOldest()
    {
        var sailing = NewWish("Sailing", minutes: 2, opinions: [Opinion(_world.Me, WishOpinionLevel.FineByMe)]);
        var kayak = NewWish(
            "Kayak",
            minutes: 3,
            opinions: [Opinion(_world.Me, WishOpinionLevel.LoveIt), Opinion(_world.MemberB, WishOpinionLevel.FineByMe)]);
        var lighthouse = NewWish("Lighthouse", minutes: 1, opinions: [Opinion(_world.MemberB, WishOpinionLevel.FineByMe)]);

        Shown(Arrange([sailing, kayak, lighthouse]), WishStatus.New).Should().Equal("Kayak", "Lighthouse", "Sailing");
        Shown(Arrange([lighthouse, sailing, kayak]), WishStatus.New).Should().Equal("Kayak", "Lighthouse", "Sailing");
    }

    [TestMethod]
    public void Arrange_SameScoreAndInstant_IsTheSameOrderWhateverTheOrderGiven()
    {
        var first = NewWish("A");
        var second = NewWish("B");

        Shown(Arrange([first, second]), WishStatus.New)
            .Should().Equal(Shown(Arrange([second, first]), WishStatus.New));
    }

    [TestMethod]
    public void Arrange_AttachedWish_IsInTheColumnOfItsOwnStatus()
    {
        var lisbon = NewWish("Lisbon", WishKind.Place, WishStatus.Selected);
        var tram = NewWish("Tram 28", WishKind.Activity, WishStatus.Rejected, lisbon);

        var board = Arrange([lisbon, tram]);

        Shown(board, WishStatus.Selected).Should().Equal("Lisbon");
        Shown(board, WishStatus.Rejected).Should().Equal("Tram 28");
    }

    [TestMethod]
    public void Arrange_EachWish_SaysHowFarTheGroupAgreesAndWhetherItIsReady()
    {
        var kayak = NewWish(
            "Kayak",
            status: WishStatus.ToWorkOn,
            opinions: [Opinion(_world.Me, WishOpinionLevel.LoveIt), Opinion(_world.MemberB, WishOpinionLevel.FineByMe)]);
        var sailing = NewWish("Sailing", status: WishStatus.ToWorkOn, opinions: [Opinion(_world.Me, WishOpinionLevel.LoveIt)]);

        var shown = Arrange([kayak, sailing]).Single(column => column.Status == WishStatus.ToWorkOn).Wishes;

        shown.Select(wish => (wish.Agreement, wish.IsReadyToSelect))
            .Should().Equal((new WishAgreement(2, 2, 60), true), (new WishAgreement(1, 2, 60), false));
        shown[1].Members.Should().Equal(new MemberAgreement(_world.Me, true), new MemberAgreement(_world.MemberB, false));
    }

    [TestMethod]
    public void Allows_FourthMustHaveOfAMember_IsRefusedAndTheThirdAllowed()
    {
        var wish = NewWish("Kayak");
        var musts = MustHavesOf(_world.Me, 3).ToList();

        Allows([.. musts, wish], wish, WishOpinionLevel.MustHave).Should().BeFalse();
        Allows([.. musts.Take(2), wish], wish, WishOpinionLevel.MustHave).Should().BeTrue();
    }

    [TestMethod]
    [DataRow(WishOpinionLevel.LoveIt)]
    [DataRow(WishOpinionLevel.FineByMe)]
    [DataRow(WishOpinionLevel.YesBut)]
    [DataRow(WishOpinionLevel.NotForMe)]
    public void Allows_AnotherLevelPastTheLimit_IsAllowed(WishOpinionLevel level)
    {
        var wish = NewWish("Kayak");

        Allows([.. MustHavesOf(_world.Me, 3), wish], wish, level).Should().BeTrue();
    }

    [TestMethod]
    public void Allows_MustHavesOfAnotherMember_DoNotCount()
    {
        var wish = NewWish("Kayak");

        Allows([.. MustHavesOf(_world.MemberB, 3), wish], wish, WishOpinionLevel.MustHave).Should().BeTrue();
    }

    [TestMethod]
    public void Allows_RejectedMustHaves_DoNotCount()
    {
        var wish = NewWish("Kayak");
        var rejected = MustHavesOf(_world.Me, 1, WishStatus.Rejected);

        Allows([.. MustHavesOf(_world.Me, 2), .. rejected, wish], wish, WishOpinionLevel.MustHave).Should().BeTrue();
    }

    [TestMethod]
    public void Allows_MustHaveOnARejectedWish_IsAllowedPastTheLimit()
    {
        var wish = NewWish("Kayak", status: WishStatus.Rejected);

        Allows([.. MustHavesOf(_world.Me, 3), wish], wish, WishOpinionLevel.MustHave).Should().BeTrue("it does not count either");
    }

    [TestMethod]
    public void Allows_FourMustHavesOnceARejectedOneCameBack_KeepsThemButTakesNoOther()
    {
        var musts = MustHavesOf(_world.Me, 4).ToList();
        var wish = NewWish("Kayak");

        Allows([.. musts, wish], musts[0], WishOpinionLevel.MustHave).Should().BeTrue("only its comment changes");
        Allows([.. musts, wish], wish, WishOpinionLevel.MustHave).Should().BeFalse();
    }

    #endregion Public Methods

    #region Private Methods

    private static WishOpinion Opinion(UserId member, WishOpinionLevel level) => WishOpinion.Restore(member, level, comment: null);

    private static IEnumerable<string> Shown(IReadOnlyList<WishColumn> board, WishStatus status) =>
        board.Single(column => column.Status == status).Wishes.Select(shown => shown.Wish.Text);

    private bool Allows(IEnumerable<Wish> wishes, Wish wish, WishOpinionLevel level) =>
        WishBoard.Allows(wishes, wish, Opinion(_world.Me, level));

    private IReadOnlyList<WishColumn> Arrange(IEnumerable<Wish> wishes) =>
        WishBoard.Arrange(wishes, new HashSet<UserId> { _world.Me, _world.MemberB }, Trip.DEFAULT_AGREEMENT_THRESHOLD);

    private IEnumerable<Wish> MustHavesOf(UserId member, int count, WishStatus status = WishStatus.New) =>
        Enumerable.Range(1, count)
            .Select(number => NewWish($"Must {number}", status: status, opinions: [Opinion(member, WishOpinionLevel.MustHave)]));

    private Wish NewWish(
        string text,
        WishKind kind = WishKind.Activity,
        WishStatus status = WishStatus.New,
        Wish? destination = null,
        int minutes = 0,
        params WishOpinion[] opinions) =>
        Wish.Restore(
            WishId.New(),
            TripId.New(),
            _world.Me,
            _world.Clock.GetCurrentInstant() + Duration.FromMinutes(minutes),
            new WishDetails(text, kind),
            destination?.Id,
            WishExtras.None,
            new WishStanding(status, opinions, []));

    #endregion Private Methods
}
