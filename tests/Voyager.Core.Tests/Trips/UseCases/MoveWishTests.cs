using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

[TestClass]
public sealed class MoveWishTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ExecuteAsync_LastWishToTheTop_TheOthersKeepTheirOrder()
    {
        var trip = _world.AddTripOfMyGroup();
        _world.AddWish(trip, "Kayak", WishKind.Activity);
        _world.AddWish(trip, "Rather nature", WishKind.Theme);
        var gulf = _world.AddWish(trip, "Golfe du Morbihan", WishKind.Destination);

        var result = await Execute(_world.MemberB, gulf.Id, 0);

        result.IsSuccess.Should().BeTrue();
        _world.ShownWishes(trip).Should().Equal("Golfe du Morbihan", "Kayak", "Rather nature");
    }

    [TestMethod]
    public async Task ExecuteAsync_FirstWishPastTheEnd_GoesLast()
    {
        var trip = _world.AddTripOfMyGroup();
        var kayak = _world.AddWish(trip, "Kayak", WishKind.Activity);
        _world.AddWish(trip, "Rather nature", WishKind.Theme);

        await Execute(_world.Me, kayak.Id, 99);

        _world.ShownWishes(trip).Should().Equal("Rather nature", "Kayak");
    }

    [TestMethod]
    public async Task ExecuteAsync_MainListWish_MovesAmongTheMainListAndKeepsTheAttachedWishesUnderTheirDestination()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);
        var nature = _world.AddWish(trip, "Rather nature", WishKind.Theme);

        await Execute(_world.Me, nature.Id, 0);

        _world.ShownWishes(trip).Should().Equal("Rather nature", "Lisbon", "Tram 28");
    }

    [TestMethod]
    public async Task ExecuteAsync_AttachedWish_MovesWithinTheListOfItsDestination()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);
        _world.AddWish(trip, "Rather nature", WishKind.Theme);
        var fado = _world.AddWish(trip, "Fado", WishKind.Activity, lisbon);

        await Execute(_world.Me, fado.Id, 0);

        _world.Wishes.Find(fado.Id)!.DestinationId.Should().Be(lisbon.Id);
        _world.ShownWishes(trip).Should().Equal("Lisbon", "Fado", "Tram 28", "Rather nature");
    }

    [TestMethod]
    public async Task ExecuteAsync_WishesOfAnotherTrip_DoNotCount()
    {
        var other = _world.AddTripOfMyGroup();
        var trip = _world.AddTripOfMyGroup();
        _world.AddWish(trip, "Kayak", WishKind.Activity);
        _world.AddWish(other, "Elsewhere");
        var nature = _world.AddWish(trip, "Rather nature", WishKind.Theme);

        await Execute(_world.Me, nature.Id, 0);

        _world.ShownWishes(trip).Should().Equal("Rather nature", "Kayak");
        _world.ShownWishes(other).Should().Equal("Elsewhere");
    }

    [TestMethod]
    public async Task ExecuteAsync_TwoMembersMoveInTurn_BothMovesApplyAndNoWishIsLostNorDuplicated()
    {
        var trip = _world.AddTripOfMyGroup();
        var kayak = _world.AddWish(trip, "Kayak", WishKind.Activity);
        _world.AddWish(trip, "Rather nature", WishKind.Theme);
        var gulf = _world.AddWish(trip, "Golfe du Morbihan", WishKind.Destination);

        await Execute(_world.Me, gulf.Id, 0);
        await Execute(_world.MemberB, kayak.Id, 2);

        _world.ShownWishes(trip).Should().Equal("Golfe du Morbihan", "Rather nature", "Kayak");
    }

    [TestMethod]
    public async Task ExecuteAsync_WishDeletedMeanwhile_ReceivesWishNotFound()
    {
        var trip = _world.AddTripOfMyGroup();
        _world.AddWish(trip, "Kayak", WishKind.Activity);
        var nature = _world.AddWish(trip, "Rather nature", WishKind.Theme);
        _world.Wishes.BeforeNextChange = () => _world.Wishes.DeleteAsync(nature.Id, CancellationToken.None);

        (await Execute(_world.Me, nature.Id, 0)).ShouldFailWith(TripsErrors.WishNotFound);
        _world.ShownWishes(trip).Should().Equal("Kayak");
    }

    [TestMethod]
    public async Task ExecuteAsync_PlaceBeforeTheFirst_IsRefused()
    {
        var trip = _world.AddTripOfMyGroup();
        var kayak = _world.AddWish(trip, "Kayak", WishKind.Activity);

        (await Execute(_world.Me, kayak.Id, -1)).ShouldFailWith(TripsErrors.Invalid(TripsErrors.POSITION_FIELD, TripsErrors.MALFORMED));
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesWishNotFoundAndTheOrderStays()
    {
        var trip = _world.AddTripOfMyGroup();
        _world.AddWish(trip, "Kayak", WishKind.Activity);
        var nature = _world.AddWish(trip, "Rather nature", WishKind.Theme);

        (await Execute(_world.MemberC, nature.Id, 0)).ShouldFailWith(TripsErrors.WishNotFound);
        _world.ShownWishes(trip).Should().Equal("Kayak", "Rather nature");
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Unit>> Execute(UserId caller, WishId id, int position) =>
        new MoveWish(_world.Wishes, _world.Trips, _world.Groups).ExecuteAsync(new MoveWish.Command(caller, id, position), CancellationToken.None);

    #endregion Private Methods
}
