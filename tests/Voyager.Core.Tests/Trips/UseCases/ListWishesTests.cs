using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

[TestClass]
public sealed class ListWishesTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ExecuteAsync_Member_SeesTheWishesOfTheTripOnlyInTheOrderShown()
    {
        var trip = _world.AddTripOfMyGroup();
        var other = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        _world.AddWish(trip, "Rather nature", WishKind.Theme);
        _world.AddWish(other, "Elsewhere");
        _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);

        var result = await Execute(_world.MemberB, trip.Id);

        result.ShouldSucceed().Select(wish => wish.Text).Should().Equal("Lisbon", "Tram 28", "Rather nature");
    }

    [TestMethod]
    public async Task ExecuteAsync_TripWithoutWishes_IsEmpty()
    {
        var trip = _world.AddTripOfMyGroup();

        (await Execute(_world.Me, trip.Id)).ShouldSucceed().Should().BeEmpty();
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesTripNotFound()
    {
        var trip = _world.AddTripOfMyGroup();
        _world.AddWish(trip, "Kayak");

        (await Execute(_world.MemberC, trip.Id)).ShouldFailWith(TripsErrors.TripNotFound);
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<IReadOnlyList<Wish>>> Execute(UserId caller, TripId trip) =>
        new ListWishes(_world.Wishes, _world.Trips, _world.Groups).ExecuteAsync(new ListWishes.Command(caller, trip), CancellationToken.None);

    #endregion Private Methods
}
