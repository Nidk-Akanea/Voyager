using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

[TestClass]
public sealed class AddWishTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ExecuteAsync_Member_NotesAnUnclassifiedWishWithThemAsAuthor()
    {
        var trip = _world.AddTripOfMyGroup();
        var id = WishId.New();

        var result = await Execute(_world.MemberB, id, trip.Id, new WishDetails("Golfe du Morbihan", null, WishKind.Unclassified));

        var wish = result.ShouldSucceed();
        wish.Id.Should().Be(id);
        wish.AuthorId.Should().Be(_world.MemberB);
        wish.Kind.Should().Be(WishKind.Unclassified);
        wish.CreatedAt.Should().Be(_world.Clock.GetCurrentInstant());
        _world.Wishes.Find(id).Should().NotBeNull();
    }

    [TestMethod]
    public async Task ExecuteAsync_AnotherWish_ComesAtTheEndOfTheMainList()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);

        await Execute(_world.Me, WishId.New(), trip.Id, new WishDetails("Kayak", null, WishKind.Activity));

        _world.ShownWishes(trip).Should().Equal("Lisbon", "Tram 28", "Kayak");
    }

    [TestMethod]
    public async Task ExecuteAsync_InvalidText_IsRefusedAndNothingIsKept()
    {
        var trip = _world.AddTripOfMyGroup();

        var result = await Execute(_world.Me, WishId.New(), trip.Id, new WishDetails("  ", null, WishKind.Theme));

        result.ShouldFailWith(TripsErrors.Invalid(TripsErrors.TEXT_FIELD, TripsErrors.REQUIRED));
        _world.Wishes.All.Should().BeEmpty();
    }

    [TestMethod]
    public async Task ExecuteAsync_EmptyIdentifier_IsRefused()
    {
        var trip = _world.AddTripOfMyGroup();

        var result = await Execute(_world.Me, new WishId(Guid.Empty), trip.Id, new WishDetails("Kayak", null, WishKind.Activity));

        result.ShouldFailWith(TripsErrors.Invalid(TripsErrors.ID_FIELD, TripsErrors.REQUIRED));
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesTripNotFoundAndNothingIsKept()
    {
        var trip = _world.AddTripOfMyGroup();

        var result = await Execute(_world.MemberC, WishId.New(), trip.Id, new WishDetails("Kayak", null, WishKind.Activity));

        result.ShouldFailWith(TripsErrors.TripNotFound);
        _world.Wishes.All.Should().BeEmpty();
    }

    [TestMethod]
    public async Task ExecuteAsync_SentAgainWithTheSameContent_KeepsASingleWish()
    {
        var trip = _world.AddTripOfMyGroup();
        var id = WishId.New();
        var details = new WishDetails("Kayak", "Rather in July", WishKind.Activity);
        await Execute(_world.Me, id, trip.Id, details);

        var again = await Execute(_world.Me, id, trip.Id, details with { Text = " Kayak " });

        again.ShouldSucceed().Id.Should().Be(id);
        _world.Wishes.All.Should().ContainSingle();
    }

    [TestMethod]
    public async Task ExecuteAsync_SameIdentifierWithAnotherContent_IsRefused()
    {
        var trip = _world.AddTripOfMyGroup();
        var id = WishId.New();
        await Execute(_world.Me, id, trip.Id, new WishDetails("Kayak", null, WishKind.Activity));

        var other = await Execute(_world.Me, id, trip.Id, new WishDetails("Surf", null, WishKind.Activity));

        other.ShouldFailWith(TripsErrors.IdAlreadyUsed);
        _world.Wishes.Find(id)!.Text.Should().Be("Kayak");
    }

    [TestMethod]
    public async Task ExecuteAsync_SameIdentifierFromAnotherMember_IsRefused()
    {
        var trip = _world.AddTripOfMyGroup();
        var id = WishId.New();
        var details = new WishDetails("Kayak", null, WishKind.Activity);
        await Execute(_world.Me, id, trip.Id, details);

        var other = await Execute(_world.MemberB, id, trip.Id, details);

        other.ShouldFailWith(TripsErrors.IdAlreadyUsed);
    }

    [TestMethod]
    public async Task ExecuteAsync_TripDeletedMeanwhile_ReceivesTripNotFound()
    {
        var trip = _world.AddTripOfMyGroup();
        var trips = new ChangingTripRepository(_world.Trips)
        {
            AfterNextFind = () => _world.Trips.DeleteAsync(trip.Id, CancellationToken.None),
        };
        var addWish = new AddWish(_world.Wishes, trips, _world.Groups, _world.Clock);

        var result = await addWish.ExecuteAsync(
            new AddWish.Command(_world.Me, WishId.New(), trip.Id, new WishDetails("Kayak", null, WishKind.Activity)),
            CancellationToken.None);

        result.ShouldFailWith(TripsErrors.TripNotFound);
        _world.Wishes.All.Should().BeEmpty();
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Wish>> Execute(UserId caller, WishId id, TripId trip, WishDetails details) =>
        new AddWish(_world.Wishes, _world.Trips, _world.Groups, _world.Clock)
            .ExecuteAsync(new AddWish.Command(caller, id, trip, details), CancellationToken.None);

    #endregion Private Methods
}
