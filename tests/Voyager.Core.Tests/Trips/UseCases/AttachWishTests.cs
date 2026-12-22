using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

[TestClass]
public sealed class AttachWishTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    [DataRow(WishKind.Activity)]
    [DataRow(WishKind.Theme)]
    public async Task ExecuteAsync_ThemeOrActivity_GoesAtTheEndOfTheListOfTheDestination(WishKind kind)
    {
        var trip = _world.AddTripOfMyGroup();
        var gulf = _world.AddWish(trip, "Golfe du Morbihan", WishKind.Destination);
        var kayak = _world.AddWish(trip, "Kayak", kind);
        _world.AddWish(trip, "Islands", WishKind.Activity, gulf);

        var result = await Attach(_world.MemberB, kayak.Id, gulf.Id);

        result.IsSuccess.Should().BeTrue();
        _world.Wishes.Find(kayak.Id)!.DestinationId.Should().Be(gulf.Id);
        _world.ShownWishes(trip).Should().Equal("Golfe du Morbihan", "Islands", "Kayak");
    }

    [TestMethod]
    public async Task ExecuteAsync_AttachedElsewhere_MovesToTheOtherDestination()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        var porto = _world.AddWish(trip, "Porto", WishKind.Destination);
        var tram = _world.AddWish(trip, "Tram", WishKind.Activity, lisbon);

        await Attach(_world.Me, tram.Id, porto.Id);

        _world.ShownWishes(trip).Should().Equal("Lisbon", "Porto", "Tram");
    }

    [TestMethod]
    public async Task ExecuteAsync_AlreadyAttachedThere_KeepsItsPlace()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);
        _world.AddWish(trip, "Fado", WishKind.Activity, lisbon);

        (await Attach(_world.Me, tram.Id, lisbon.Id)).IsSuccess.Should().BeTrue();
        _world.ShownWishes(trip).Should().Equal("Lisbon", "Tram 28", "Fado");
    }

    [TestMethod]
    public async Task ExecuteAsync_ToADestinationNotedJustNow_Works()
    {
        var trip = _world.AddTripOfMyGroup();
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity);
        var noted = await new AddWish(_world.Wishes, _world.Trips, _world.Groups, _world.Clock).ExecuteAsync(
            new AddWish.Command(_world.MemberB, WishId.New(), trip.Id, new WishDetails("Lisbon", null, WishKind.Destination)),
            CancellationToken.None);

        (await Attach(_world.Me, tram.Id, noted.ShouldSucceed().Id)).IsSuccess.Should().BeTrue();
        _world.ShownWishes(trip).Should().Equal("Lisbon", "Tram 28");
    }

    [TestMethod]
    public async Task ExecuteAsync_ToAWishThatIsNotADestination_IsRefused()
    {
        var trip = _world.AddTripOfMyGroup();
        var nature = _world.AddWish(trip, "Rather nature", WishKind.Theme);
        var kayak = _world.AddWish(trip, "Kayak", WishKind.Activity);

        (await Attach(_world.Me, kayak.Id, nature.Id)).ShouldFailWith(TripsErrors.NotADestination);
        _world.Wishes.Find(kayak.Id)!.DestinationId.Should().BeNull();
    }

    [TestMethod]
    [DataRow(WishKind.Destination)]
    [DataRow(WishKind.Unclassified)]
    public async Task ExecuteAsync_WishThatIsNeitherThemeNorActivity_IsRefused(WishKind kind)
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        var wish = _world.AddWish(trip, "Sintra", kind);

        (await Attach(_world.Me, wish.Id, lisbon.Id)).ShouldFailWith(TripsErrors.CannotBeAttached);
        _world.Wishes.Find(wish.Id)!.DestinationId.Should().BeNull();
    }

    [TestMethod]
    public async Task ExecuteAsync_DestinationOfAnotherTrip_IsNotFound()
    {
        var trip = _world.AddTripOfMyGroup();
        var other = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(other, "Lisbon", WishKind.Destination);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity);

        (await Attach(_world.Me, tram.Id, lisbon.Id)).ShouldFailWith(TripsErrors.DestinationNotFound);
    }

    [TestMethod]
    public async Task ExecuteAsync_DestinationDeletedMeanwhile_IsRefusedAndTheWishStaysWhereItWas()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity);
        _world.AddWish(trip, "Rather nature", WishKind.Theme);
        _world.Wishes.BeforeNextChange = () => _world.Wishes.DeleteAsync(lisbon.Id, CancellationToken.None);

        (await Attach(_world.Me, tram.Id, lisbon.Id)).ShouldFailWith(TripsErrors.DestinationNotFound);
        _world.ShownWishes(trip).Should().Equal("Tram 28", "Rather nature");
    }

    [TestMethod]
    public async Task ExecuteAsync_DestinationClassedOtherwiseMeanwhile_SaysItIsNoLongerADestination()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity);
        _world.Wishes.BeforeNextChange = () =>
            _world.Wishes.UpdateAsync(lisbon.Id, new WishDetails("Lisbon", null, WishKind.Theme), CancellationToken.None);

        (await Attach(_world.Me, tram.Id, lisbon.Id)).ShouldFailWith(TripsErrors.NotADestination);
        _world.Wishes.Find(tram.Id)!.DestinationId.Should().BeNull();
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesWishNotFound()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity);

        (await Attach(_world.MemberC, tram.Id, lisbon.Id)).ShouldFailWith(TripsErrors.WishNotFound);
    }

    [TestMethod]
    public async Task Detach_AttachedWish_GoesBackToTheEndOfTheMainList()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);
        _world.AddWish(trip, "Rather nature", WishKind.Theme);

        var result = await Detach(_world.MemberB, tram.Id);

        result.IsSuccess.Should().BeTrue();
        _world.Wishes.Find(tram.Id)!.DestinationId.Should().BeNull();
        _world.ShownWishes(trip).Should().Equal("Lisbon", "Rather nature", "Tram 28");
    }

    [TestMethod]
    public async Task Detach_WishAttachedToNothing_StaysWhereItIs()
    {
        var trip = _world.AddTripOfMyGroup();
        var kayak = _world.AddWish(trip, "Kayak", WishKind.Activity);
        _world.AddWish(trip, "Rather nature", WishKind.Theme);

        (await Detach(_world.Me, kayak.Id)).IsSuccess.Should().BeTrue();
        _world.ShownWishes(trip).Should().Equal("Kayak", "Rather nature");
    }

    [TestMethod]
    public async Task Detach_WishDeletedMeanwhile_ReceivesWishNotFound()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);
        _world.Wishes.BeforeNextChange = () => _world.Wishes.DeleteAsync(tram.Id, CancellationToken.None);

        (await Detach(_world.Me, tram.Id)).ShouldFailWith(TripsErrors.WishNotFound);
    }

    [TestMethod]
    public async Task Detach_MemberOfAnotherGroup_ReceivesWishNotFound()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);

        (await Detach(_world.MemberC, tram.Id)).ShouldFailWith(TripsErrors.WishNotFound);
        _world.Wishes.Find(tram.Id)!.DestinationId.Should().Be(lisbon.Id);
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Unit>> Attach(UserId caller, WishId id, WishId destination) =>
        new AttachWish(_world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new AttachWish.Command(caller, id, destination), CancellationToken.None);

    private Task<Result<Unit>> Detach(UserId caller, WishId id) =>
        new DetachWish(_world.Wishes, _world.Trips, _world.Groups).ExecuteAsync(new DetachWish.Command(caller, id), CancellationToken.None);

    #endregion Private Methods
}
