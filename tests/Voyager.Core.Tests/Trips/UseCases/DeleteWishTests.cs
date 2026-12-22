using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

[TestClass]
public sealed class DeleteWishTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ExecuteAsync_AnotherMember_DeletesTheWishForGood()
    {
        var trip = _world.AddTripOfMyGroup();
        var kayak = _world.AddWish(trip, "Kayak", WishKind.Activity);
        _world.AddWish(trip, "Rather nature", WishKind.Theme);

        var result = await Execute(_world.MemberB, kayak.Id);

        result.IsSuccess.Should().BeTrue();
        _world.Wishes.Find(kayak.Id).Should().BeNull();
        _world.ShownWishes(trip).Should().Equal("Rather nature");
    }

    [TestMethod]
    public async Task ExecuteAsync_Destination_DetachesItsWishesToTheEndOfTheMainListInTheirOrder()
    {
        var trip = _world.AddTripOfMyGroup();
        var gulf = _world.AddWish(trip, "Golfe du Morbihan", WishKind.Destination);
        _world.AddWish(trip, "Kayak", WishKind.Activity, gulf);
        _world.AddWish(trip, "Rather nature", WishKind.Theme);
        _world.AddWish(trip, "Islands", WishKind.Activity, gulf);

        await Execute(_world.Me, gulf.Id);

        _world.ShownWishes(trip).Should().Equal("Rather nature", "Kayak", "Islands");
        _world.Wishes.All.Should().OnlyContain(wish => wish.DestinationId == null);
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesWishNotFoundAndTheWishStays()
    {
        var trip = _world.AddTripOfMyGroup();
        var kayak = _world.AddWish(trip, "Kayak", WishKind.Activity);

        (await Execute(_world.MemberC, kayak.Id)).ShouldFailWith(TripsErrors.WishNotFound);
        _world.Wishes.Find(kayak.Id).Should().NotBeNull();
    }

    [TestMethod]
    public async Task ExecuteAsync_AlreadyDeleted_ReceivesWishNotFound()
    {
        (await Execute(_world.Me, WishId.New())).ShouldFailWith(TripsErrors.WishNotFound);
    }

    [TestMethod]
    public async Task DeleteTrip_DeletesItsWishesAndOnlyThose()
    {
        var trip = _world.AddTripOfMyGroup();
        var other = _world.AddTripOfMyGroup();
        var gulf = _world.AddWish(trip, "Golfe du Morbihan", WishKind.Destination);
        _world.AddWish(trip, "Kayak", WishKind.Activity, gulf);
        var kept = _world.AddWish(other, "Lisbon", WishKind.Destination);

        var result = await new DeleteTrip(_world.Trips, _world.Groups)
            .ExecuteAsync(new DeleteTrip.Command(_world.Me, trip.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        _world.Wishes.All.Should().Equal(kept);
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Unit>> Execute(UserId caller, WishId id) =>
        new DeleteWish(_world.Wishes, _world.Trips, _world.Groups).ExecuteAsync(new DeleteWish.Command(caller, id), CancellationToken.None);

    #endregion Private Methods
}
