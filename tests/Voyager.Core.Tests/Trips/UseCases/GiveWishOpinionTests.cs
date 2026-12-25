using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

[TestClass]
public sealed class GiveWishOpinionTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ExecuteAsync_TwoMembers_AddTheirPointsAndSayWhoThinksWhat()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak", status: WishStatus.Selected);

        (await Give(_world.Me, kayak, WishOpinionLevel.LoveIt)).IsSuccess.Should().BeTrue();
        (await Give(_world.MemberB, kayak, WishOpinionLevel.FineByMe)).IsSuccess.Should().BeTrue();

        StandingOf(kayak).Score.Should().Be(5);
        StandingOf(kayak).OpinionOf(_world.Me)!.Level.Should().Be(WishOpinionLevel.LoveIt);
        StandingOf(kayak).OpinionOf(_world.MemberB)!.Level.Should().Be(WishOpinionLevel.FineByMe);
        StandingOf(kayak).Status.Should().Be(WishStatus.Selected, "an opinion never changes the status");
    }

    [TestMethod]
    public async Task ExecuteAsync_AnotherOpinion_ReplacesTheFirst()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");
        await Give(_world.Me, kayak, WishOpinionLevel.LoveIt);

        await Give(_world.Me, kayak, WishOpinionLevel.NotForMe, " Seasick ");

        var opinion = StandingOf(kayak).Opinions.Should().ContainSingle().Subject;
        opinion.Level.Should().Be(WishOpinionLevel.NotForMe);
        opinion.Comment.Should().Be("Seasick");
    }

    [TestMethod]
    public async Task ExecuteAsync_YesButWithoutCondition_IsRefusedAndTheOpinionBeforeStays()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");
        await Give(_world.Me, kayak, WishOpinionLevel.LoveIt);

        (await Give(_world.Me, kayak, WishOpinionLevel.YesBut))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.COMMENT_FIELD, TripsErrors.REQUIRED));

        StandingOf(kayak).OpinionOf(_world.Me)!.Level.Should().Be(WishOpinionLevel.LoveIt);
    }

    [TestMethod]
    public async Task ExecuteAsync_FourthMustHave_IsRefusedUntilOneIsChanged()
    {
        var trip = _world.AddTripOfMyGroup();
        var must = WishOpinion.Restore(_world.Me, WishOpinionLevel.MustHave, comment: null);
        var first = _world.AddWish(trip, "Must 1", opinions: must);
        _world.AddWish(trip, "Must 2", opinions: must);
        _world.AddWish(trip, "Must 3", opinions: must);
        var kayak = _world.AddWish(trip, "Kayak");

        (await Give(_world.Me, kayak, WishOpinionLevel.MustHave)).ShouldFailWith(TripsErrors.TooManyMustHaves);
        StandingOf(kayak).Opinions.Should().BeEmpty();

        await Give(_world.Me, first, WishOpinionLevel.LoveIt);
        (await Give(_world.Me, kayak, WishOpinionLevel.MustHave)).IsSuccess.Should().BeTrue();
    }

    [TestMethod]
    public async Task ExecuteAsync_WishDeletedMeanwhile_ReceivesWishNotFound()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");
        _world.Wishes.BeforeNextChange = () => _world.Wishes.DeleteAsync(kayak.Id, CancellationToken.None);

        (await Give(_world.Me, kayak, WishOpinionLevel.MustHave)).ShouldFailWith(TripsErrors.WishNotFound);
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesWishNotFoundWhateverTheRequest()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");

        (await Give(_world.MemberC, kayak, WishOpinionLevel.LoveIt)).ShouldFailWith(TripsErrors.WishNotFound);
        (await Give(_world.MemberC, kayak, WishOpinionLevel.YesBut)).ShouldFailWith(TripsErrors.WishNotFound);
        StandingOf(kayak).Opinions.Should().BeEmpty();
    }

    [TestMethod]
    public void Command_WritesNothingOfTheComment()
    {
        new GiveWishOpinion.Command(_world.Me, WishId.New(), WishOpinionLevel.NotForMe, "A secret").ToString()
            .Should().Be("GiveWishOpinion.Command");
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Unit>> Give(UserId caller, Wish wish, WishOpinionLevel level, string? comment = null) =>
        new GiveWishOpinion(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new GiveWishOpinion.Command(caller, wish.Id, level, comment), CancellationToken.None);

    private WishStanding StandingOf(Wish wish) => _world.Wishes.Find(wish.Id)!.Standing;

    #endregion Private Methods
}
