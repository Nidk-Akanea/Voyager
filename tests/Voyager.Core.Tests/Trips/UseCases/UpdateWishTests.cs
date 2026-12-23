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

        var result = await Execute(_world.MemberB, wish.Id, new WishDetails("Golfe du Morbihan", "Rather in July", WishKind.Destination));

        var changed = result.ShouldSucceed();
        changed.Kind.Should().Be(WishKind.Destination);
        changed.Note.Should().Be("Rather in July");
        changed.AuthorId.Should().Be(_world.Me);
        changed.CreatedAt.Should().Be(wish.CreatedAt);
    }

    [TestMethod]
    public async Task ExecuteAsync_InvalidNote_IsRefusedAndTheWishStays()
    {
        var trip = _world.AddTripOfMyGroup();
        var wish = _world.AddWish(trip, "Kayak", WishKind.Activity);

        var result = await Execute(_world.Me, wish.Id, new WishDetails("Kayak", new string('a', 1001), WishKind.Activity));

        result.ShouldFailWith(TripsErrors.Invalid(TripsErrors.NOTE_FIELD, TripsErrors.TOO_LONG));
        _world.Wishes.Find(wish.Id)!.Note.Should().BeNull();
    }

    [TestMethod]
    public async Task ExecuteAsync_DestinationBecomesAnActivity_DetachesItsWishesToTheEndOfTheMainList()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);
        var fado = _world.AddWish(trip, "Fado", WishKind.Activity, lisbon);
        _world.AddWish(trip, "Rather nature", WishKind.Theme);

        await Execute(_world.Me, lisbon.Id, new WishDetails("Lisbon", null, WishKind.Activity));

        _world.Wishes.Find(tram.Id)!.DestinationId.Should().BeNull();
        _world.Wishes.Find(fado.Id)!.DestinationId.Should().BeNull();
        _world.ShownWishes(trip).Should().Equal("Lisbon", "Rather nature", "Tram 28", "Fado");
    }

    [TestMethod]
    [DataRow(WishKind.Destination)]
    [DataRow(WishKind.Unclassified)]
    public async Task ExecuteAsync_AttachedWishNoLongerThemeNorActivity_IsDetached(WishKind kind)
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);

        var result = await Execute(_world.Me, tram.Id, new WishDetails("Tram 28", null, kind));

        result.ShouldSucceed().DestinationId.Should().BeNull();
    }

    [TestMethod]
    public async Task ExecuteAsync_AttachedActivityBecomesATheme_StaysAttached()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);

        var result = await Execute(_world.Me, tram.Id, new WishDetails("Trams", null, WishKind.Theme));

        result.ShouldSucceed().DestinationId.Should().Be(lisbon.Id);
    }

    [TestMethod]
    public async Task ExecuteAsync_DestinationStaysADestination_KeepsItsWishes()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        var tram = _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);

        await Execute(_world.Me, lisbon.Id, new WishDetails("Lisboa", "Three days", WishKind.Destination));

        _world.Wishes.Find(tram.Id)!.DestinationId.Should().Be(lisbon.Id);
        _world.ShownWishes(trip).Should().Equal("Lisboa", "Tram 28");
    }

    [TestMethod]
    public async Task ExecuteAsync_WishDeletedMeanwhile_ReceivesWishNotFound()
    {
        var trip = _world.AddTripOfMyGroup();
        var wish = _world.AddWish(trip, "Kayak", WishKind.Activity);
        _world.Wishes.BeforeNextChange = () => _world.Wishes.DeleteAsync(wish.Id, CancellationToken.None);

        var result = await Execute(_world.Me, wish.Id, new WishDetails("Sea kayak", null, WishKind.Activity));

        result.ShouldFailWith(TripsErrors.WishNotFound);
        _world.Wishes.All.Should().BeEmpty();
    }

    [TestMethod]
    public async Task ExecuteAsync_TwoMembersInTurn_TheLastSaveWins()
    {
        var trip = _world.AddTripOfMyGroup();
        var wish = _world.AddWish(trip, "Kayak", WishKind.Activity);

        await Execute(_world.Me, wish.Id, new WishDetails("Sea kayak", null, WishKind.Activity));
        await Execute(_world.MemberB, wish.Id, new WishDetails("River kayak", null, WishKind.Activity));

        _world.Wishes.Find(wish.Id)!.Text.Should().Be("River kayak");
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesWishNotFoundAndTheWishStays()
    {
        var trip = _world.AddTripOfMyGroup();
        var wish = _world.AddWish(trip, "Kayak", WishKind.Activity);

        var result = await Execute(_world.MemberC, wish.Id, new WishDetails("Hijacked", null, WishKind.Activity));

        result.ShouldFailWith(TripsErrors.WishNotFound);
        _world.Wishes.Find(wish.Id)!.Text.Should().Be("Kayak");
    }

    [TestMethod]
    public async Task ExecuteAsync_UnknownWish_ReceivesWishNotFound()
    {
        (await Execute(_world.Me, WishId.New(), new WishDetails("Kayak", null, WishKind.Activity))).ShouldFailWith(TripsErrors.WishNotFound);
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Wish>> Execute(UserId caller, WishId id, WishDetails details) =>
        new UpdateWish(_world.Wishes, _world.Trips, _world.Groups).ExecuteAsync(new UpdateWish.Command(caller, id, details), CancellationToken.None);

    #endregion Private Methods
}
