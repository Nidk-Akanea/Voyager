using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

[TestClass]
public sealed class ChangeWishStatusTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ExecuteAsync_AnyMember_ChangesTheStatusAndTheOpinionsStay()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak", opinions: Opinion(_world.Me, WishOpinionLevel.LoveIt));

        (await Execute(_world.MemberB, kayak.Id, WishStatus.ToWorkOn)).IsSuccess.Should().BeTrue();

        StandingOf(kayak).Status.Should().Be(WishStatus.ToWorkOn);
        StandingOf(kayak).Score.Should().Be(3);
    }

    [TestMethod]
    public async Task ExecuteAsync_RejectedWish_ComesBackToBeWorkedOn()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak", status: WishStatus.Rejected);

        (await Execute(_world.Me, kayak.Id, WishStatus.Selected)).ShouldFailWith(TripsErrors.StatusChangeNotAllowed);
        (await Execute(_world.Me, kayak.Id, WishStatus.ToWorkOn)).IsSuccess.Should().BeTrue();

        StandingOf(kayak).Status.Should().Be(WishStatus.ToWorkOn);
    }

    [TestMethod]
    public async Task ExecuteAsync_RejectANewMustHave_IsNotAskedToConfirmWhatIsNotAllowed()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak", opinions: Opinion(_world.MemberB, WishOpinionLevel.MustHave));

        (await Execute(_world.Me, kayak.Id, WishStatus.Rejected)).ShouldFailWith(TripsErrors.StatusChangeNotAllowed);
        StandingOf(kayak).Status.Should().Be(WishStatus.New);
    }

    [TestMethod]
    public async Task ExecuteAsync_MovedByAnotherMemberMeanwhile_IsRefused()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak", status: WishStatus.ToWorkOn);
        _world.Wishes.BeforeNextChange = () =>
            _world.Wishes.ChangeStatusAsync(kayak.Id, WishStatus.Rejected, confirmed: false, CancellationToken.None);

        (await Execute(_world.Me, kayak.Id, WishStatus.Selected)).ShouldFailWith(TripsErrors.StatusChangeNotAllowed);
        StandingOf(kayak).Status.Should().Be(WishStatus.Rejected);
    }

    [TestMethod]
    public async Task ExecuteAsync_RejectAMustHaveOfAnotherMember_AsksForAConfirmationFirst()
    {
        var kayak = _world.AddWish(
            _world.AddTripOfMyGroup(),
            "Kayak",
            status: WishStatus.ToWorkOn,
            opinions: Opinion(_world.MemberB, WishOpinionLevel.MustHave));

        (await Execute(_world.Me, kayak.Id, WishStatus.Rejected)).ShouldFailWith(TripsErrors.RejectionNotConfirmed);
        StandingOf(kayak).Status.Should().Be(WishStatus.ToWorkOn);

        (await Execute(_world.Me, kayak.Id, WishStatus.Rejected, confirmed: true)).IsSuccess.Should().BeTrue();
        StandingOf(kayak).Status.Should().Be(WishStatus.Rejected);
    }

    [TestMethod]
    public async Task ExecuteAsync_BecomesAMustHaveMeanwhile_AsksForAConfirmation()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak", status: WishStatus.ToWorkOn);
        _world.Wishes.BeforeNextChange = () =>
            _world.Wishes.GiveOpinionAsync(kayak.Id, Opinion(_world.MemberB, WishOpinionLevel.MustHave), CancellationToken.None);

        (await Execute(_world.Me, kayak.Id, WishStatus.Rejected)).ShouldFailWith(TripsErrors.RejectionNotConfirmed);
    }

    [TestMethod]
    public async Task ExecuteAsync_StatusThatDoesNotExist_IsRefused()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");

        (await Execute(_world.Me, kayak.Id, (WishStatus)42))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.STATUS_FIELD, TripsErrors.MALFORMED));
    }

    [TestMethod]
    public async Task ExecuteAsync_WishDeletedMeanwhile_ReceivesWishNotFound()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak", status: WishStatus.ToWorkOn);
        _world.Wishes.BeforeNextChange = () => _world.Wishes.DeleteAsync(kayak.Id, CancellationToken.None);

        (await Execute(_world.Me, kayak.Id, WishStatus.Selected)).ShouldFailWith(TripsErrors.WishNotFound);
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesWishNotFoundWhateverTheRequest()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak", opinions: Opinion(_world.Me, WishOpinionLevel.MustHave));

        (await Execute(_world.MemberC, kayak.Id, WishStatus.Rejected)).ShouldFailWith(TripsErrors.WishNotFound);
        (await Execute(_world.MemberC, kayak.Id, (WishStatus)42)).ShouldFailWith(TripsErrors.WishNotFound);
        StandingOf(kayak).Status.Should().Be(WishStatus.New);
    }

    #endregion Public Methods

    #region Private Methods

    private static WishOpinion Opinion(UserId member, WishOpinionLevel level) => WishOpinion.Restore(member, level, comment: null);

    private Task<Result<Unit>> Execute(UserId caller, WishId id, WishStatus status, bool confirmed = false) =>
        new ChangeWishStatus(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new ChangeWishStatus.Command(caller, id, status, confirmed), CancellationToken.None);

    private WishStanding StandingOf(Wish wish) => _world.Wishes.Find(wish.Id)!.Standing;

    #endregion Private Methods
}
