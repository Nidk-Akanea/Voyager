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

        board.Columns.Select(column => string.Join(", ", column.Wishes.Select(shown => shown.Wish.Text)))
            .Should().Equal("Kayak, Sailing", string.Empty, "Lighthouse", string.Empty);
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberWhoLeftTheGroup_NoLongerCountsInTheAgreement()
    {
        var trip = _world.AddTripOfMyGroup();
        AddKayakLovedBy(_world.MemberB, trip);

        (await ShownAsync(trip)).Agreement.Should().Be(new WishAgreement(1, 2, 60));

        _world.Groups.Remove(_world.MemberB, _world.Group);

        (await ShownAsync(trip)).Agreement.Should().Be(new WishAgreement(0, 1, 60));
    }

    [TestMethod]
    public async Task ExecuteAsync_ThresholdChanged_IsTheOneOfTheTrip()
    {
        var trip = _world.AddTripOfMyGroup();
        AddKayakLovedBy(_world.Me, trip);
        (await ShownAsync(trip)).IsReadyToSelect.Should().BeFalse();

        await _world.Trips.ChangeAgreementThresholdAsync(trip.Id, 50, CancellationToken.None);

        (await ShownAsync(trip)).IsReadyToSelect.Should().BeTrue();
    }

    [TestMethod]
    public async Task ExecuteAsync_ImagesOnTwoTrips_WeighsThoseOfTheTripOnly()
    {
        var files = WebPBuilder.Files();
        var image = WishImage.Create(WishImageId.New(), _world.Me, _world.Clock.GetCurrentInstant(), files).Value;
        var extras = WishExtras.None with { Images = new WishImages([image]) };
        var trip = _world.AddTripOfMyGroup();
        _world.AddWish(trip, "Kayak", extras: extras);
        _world.AddWish(_world.AddTripOfMyGroup(), "Elsewhere", extras: extras);

        (await Execute(_world.Me, trip.Id)).ShouldSucceed().FileVolume.UsedBytes.Should().Be(files.ByteCount);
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

    // Ready to be selected, if one member is enough.
    private void AddKayakLovedBy(UserId member, Trip trip) =>
        _world.AddWish(
            trip,
            "Kayak",
            WishKind.Activity,
            status: WishStatus.ToWorkOn,
            opinions: WishOpinion.Restore(member, WishOpinionLevel.LoveIt, comment: null));

    private Task<Result<WishBoardView>> Execute(UserId caller, TripId trip) =>
        new GetWishBoard(_world.Wishes, _world.Trips, _world.Pictures, _world.Groups)
            .ExecuteAsync(new GetWishBoard.Command(caller, trip), CancellationToken.None);

    // The only wish of the trip.
    private async Task<BoardWish> ShownAsync(Trip trip) =>
        (await Execute(_world.Me, trip.Id)).ShouldSucceed().Columns.SelectMany(column => column.Wishes).Single();

    #endregion Private Methods
}
