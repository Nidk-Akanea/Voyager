using AwesomeAssertions;

using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class WishListTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public void Arrange_NoWish_IsEmpty()
    {
        WishList.Arrange([]).Should().BeEmpty();
    }

    [TestMethod]
    public void Arrange_EachDestinationIsFollowedByItsWishesInTheirOrder()
    {
        var trip = _world.AddTripOfMyGroup();
        var lisbon = _world.AddWish(trip, "Lisbon", WishKind.Destination);
        _world.AddWish(trip, "Rather nature", WishKind.Theme);
        _world.AddWish(trip, "Tram 28", WishKind.Activity, lisbon);
        var porto = _world.AddWish(trip, "Porto", WishKind.Destination);
        _world.AddWish(trip, "Cellars", WishKind.Activity, porto);
        _world.AddWish(trip, "Fado", WishKind.Activity, lisbon);

        _world.ShownWishes(trip).Should().Equal("Lisbon", "Tram 28", "Fado", "Rather nature", "Porto", "Cellars");
    }

    [TestMethod]
    public void Arrange_WishWhoseDestinationIsMissing_ComesLastRatherThanLost()
    {
        var trip = _world.AddTripOfMyGroup();
        var gone = Wish.Create(
            WishId.New(), trip.Id, _world.Me, _world.Clock.GetCurrentInstant(), new WishDetails("Gone", null, WishKind.Destination)).Value;
        var orphan = _world.AddWish(trip, "Tram 28", WishKind.Activity, gone);
        var first = _world.AddWish(trip, "Kayak", WishKind.Activity);

        WishList.Arrange([orphan, first]).Should().Equal(first, orphan);
    }

    #endregion Public Methods
}
