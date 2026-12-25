using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

[TestClass]
public sealed class WithdrawWishOpinionTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ExecuteAsync_OwnOpinion_NoLongerCountsAndTheOthersStay()
    {
        var kayak = _world.AddWish(
            _world.AddTripOfMyGroup(),
            "Kayak",
            opinions:
            [
                WishOpinion.Restore(_world.Me, WishOpinionLevel.LoveIt, "On the sea"),
                WishOpinion.Restore(_world.MemberB, WishOpinionLevel.FineByMe, comment: null),
            ]);

        (await Withdraw(_world.Me, kayak)).IsSuccess.Should().BeTrue();

        _world.Wishes.Find(kayak.Id)!.Standing.Opinions.Should().ContainSingle().Which.MemberId.Should().Be(_world.MemberB);
    }

    [TestMethod]
    public async Task ExecuteAsync_NoOpinion_ChangesNothing()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");

        (await Withdraw(_world.Me, kayak)).IsSuccess.Should().BeTrue();
    }

    [TestMethod]
    public async Task ExecuteAsync_WishDeletedMeanwhile_ReceivesWishNotFound()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");
        _world.Wishes.BeforeNextChange = () => _world.Wishes.DeleteAsync(kayak.Id, CancellationToken.None);

        (await Withdraw(_world.Me, kayak)).ShouldFailWith(TripsErrors.WishNotFound);
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesWishNotFound()
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");

        (await Withdraw(_world.MemberC, kayak)).ShouldFailWith(TripsErrors.WishNotFound);
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Unit>> Withdraw(UserId caller, Wish wish) =>
        new WithdrawWishOpinion(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new WithdrawWishOpinion.Command(caller, wish.Id), CancellationToken.None);

    #endregion Private Methods
}
