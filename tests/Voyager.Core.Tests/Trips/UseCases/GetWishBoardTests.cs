using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

[TestClass]
public sealed class GetWishBoardTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ExecuteAsync_Member_SeesTheWishesOfTheTripOnlyInTheirColumns()
    {
        var trip = _world.AddTripOfMyGroup();
        _world.AddWish(trip, "Sailing");
        _world.AddWish(trip, "Kayak", opinions: WishOpinion.Restore(_world.Me, WishOpinionLevel.LoveIt, comment: null));
        _world.AddWish(trip, "Lighthouse", status: WishStatus.Selected);
        _world.AddWish(_world.AddTripOfMyGroup(), "Elsewhere");

        var board = (await Execute(_world.MemberB, trip.Id)).ShouldSucceed();

        board.Select(column => string.Join(", ", column.Wishes.Select(wish => wish.Text)))
            .Should().Equal("Kayak, Sailing", string.Empty, "Lighthouse", string.Empty);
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

    private Task<Result<IReadOnlyList<WishColumn>>> Execute(UserId caller, TripId trip) =>
        new GetWishBoard(_world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new GetWishBoard.Command(caller, trip), CancellationToken.None);

    #endregion Private Methods
}
