using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

[TestClass]
public sealed class UpdateWishTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ExecuteAsync_AnotherMember_ClassesAndRefinesTheWishAndTheAuthorStays()
    {
        var trip = _world.AddTripOfMyGroup();
        var wish = _world.AddWish(trip, "Golfe du Morbihan");

        var result = await Execute(_world.MemberB, wish.Id, new WishDetails("Gulf of Morbihan", WishKind.Place));

        var changed = result.ShouldSucceed();
        changed.Kind.Should().Be(WishKind.Place);
        changed.Text.Should().Be("Gulf of Morbihan");
        changed.AuthorId.Should().Be(_world.Me);
        changed.CreatedAt.Should().Be(wish.CreatedAt);
    }

    [TestMethod]
    public async Task ExecuteAsync_InvalidText_IsRefusedAndTheWishStays()
    {
        var trip = _world.AddTripOfMyGroup();
        var wish = _world.AddWish(trip, "Kayak", WishKind.Activity);

        var result = await Execute(_world.Me, wish.Id, new WishDetails(new string('a', 201), WishKind.Activity));

        result.ShouldFailWith(TripsErrors.Invalid(TripsErrors.TEXT_FIELD, TripsErrors.TOO_LONG));
        _world.Wishes.Find(wish.Id)!.Text.Should().Be("Kayak");
    }

    [TestMethod]
    public async Task ExecuteAsync_DestinationBecomesAnActivity_DetachesItsWishesToTheEndOfTheMainList()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Place);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);
        var fado = _world.AddWish(trip, "Fado", WishKind.Activity, lisbon);
        _world.AddWish(trip, "Rather nature", WishKind.Theme);

        await Execute(_world.Me, lisbon.Id, new WishDetails("Lisbon", WishKind.Activity));

        _world.Wishes.Find(tram.Id)!.DestinationId.Should().BeNull();
        _world.Wishes.Find(fado.Id)!.DestinationId.Should().BeNull();
        _world.ShownWishes(trip).Should().Equal("Lisbon", "Rather nature", "Tram 28", "Fado");
    }

    [TestMethod]
    [DataRow(WishKind.Place)]
    [DataRow(WishKind.Unclassified)]
    public async Task ExecuteAsync_AttachedWishThatMayNoLongerBe_IsDetached(WishKind kind)
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Place);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);

        var result = await Execute(_world.Me, tram.Id, new WishDetails("Tram 28", kind));

        result.ShouldSucceed().DestinationId.Should().BeNull();
    }

    [TestMethod]
    public async Task ExecuteAsync_AttachedActivityBecomesATheme_StaysAttached()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Place);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);

        var result = await Execute(_world.Me, tram.Id, new WishDetails("Trams", WishKind.Theme));

        result.ShouldSucceed().DestinationId.Should().Be(lisbon.Id);
    }

    [TestMethod]
    public async Task ExecuteAsync_DestinationStaysADestination_KeepsItsWishes()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Place);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);

        await Execute(_world.Me, lisbon.Id, new WishDetails("Lisboa", WishKind.Place));

        _world.Wishes.Find(tram.Id)!.DestinationId.Should().Be(lisbon.Id);
        _world.ShownWishes(trip).Should().Equal("Lisboa", "Tram 28");
    }

    [TestMethod]
    public async Task ExecuteAsync_WishDeletedMeanwhile_ReceivesWishNotFound()
    {
        var trip = _world.AddTripOfMyGroup();
        var wish = _world.AddWish(trip, "Kayak", WishKind.Activity);
        _world.Wishes.BeforeNextChange = () => _world.Wishes.DeleteAsync(wish.Id, CancellationToken.None);

        var result = await Execute(_world.Me, wish.Id, new WishDetails("Sea kayak", WishKind.Activity));

        result.ShouldFailWith(TripsErrors.WishNotFound);
        _world.Wishes.All.Should().BeEmpty();
    }

    [TestMethod]
    public async Task ExecuteAsync_TwoMembersInTurn_TheLastSaveWins()
    {
        var trip = _world.AddTripOfMyGroup();
        var wish = _world.AddWish(trip, "Kayak", WishKind.Activity);

        await Execute(_world.Me, wish.Id, new WishDetails("Sea kayak", WishKind.Activity));
        await Execute(_world.MemberB, wish.Id, new WishDetails("River kayak", WishKind.Activity));

        _world.Wishes.Find(wish.Id)!.Text.Should().Be("River kayak");
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesWishNotFoundAndTheWishStays()
    {
        var trip = _world.AddTripOfMyGroup();
        var wish = _world.AddWish(trip, "Kayak", WishKind.Activity);

        var result = await Execute(_world.MemberC, wish.Id, new WishDetails("Hijacked", WishKind.Activity));

        result.ShouldFailWith(TripsErrors.WishNotFound);
        _world.Wishes.Find(wish.Id)!.Text.Should().Be("Kayak");
    }

    [TestMethod]
    public async Task ExecuteAsync_UnknownWish_ReceivesWishNotFound()
    {
        (await Execute(_world.Me, WishId.New(), new WishDetails("Kayak", WishKind.Activity))).ShouldFailWith(TripsErrors.WishNotFound);
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Wish>> Execute(UserId caller, WishId id, WishDetails details) =>
        new UpdateWish(_world.Wishes, _world.Trips, _world.Groups).ExecuteAsync(new UpdateWish.Command(caller, id, details), CancellationToken.None);

    #endregion Private Methods
}
