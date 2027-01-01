using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

[TestClass]
public sealed class ChangeTripAmbienceTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    [DataRow(0)]
    [DataRow(100)]
    public async Task ExecuteAsync_AnyMemberOfTheGroup_ChangesTheAmbienceForAll(int presence)
    {
        var trip = _world.AddTripOfMyGroup();
        var expected = TripAmbience.Restore(Backdrop.Mountain, null, presence);

        (await Execute(_world.MemberB, trip.Id, Backdrop.Mountain, presence)).ShouldSucceed().Ambience.Should().Be(expected);

        _world.Trips.Find(trip.Id)!.Ambience.Should().Be(expected);
    }

    [TestMethod]
    public async Task ExecuteAsync_RenamedByAnotherMemberMeanwhile_KeepsBothChanges()
    {
        var trip = _world.AddTripOfMyGroup();
        var trips = new ChangingTripRepository(_world.Trips)
        {
            AfterNextFind = () => _world.Trips.RenameAsync(trip.Id, "Brittany 2027", CancellationToken.None),
        };

        var changed = (await Execute(_world.Me, trip.Id, Backdrop.City, 30, trips)).ShouldSucceed();

        changed.Name.Should().Be("Brittany 2027");
        changed.Ambience.Backdrop.Should().Be(Backdrop.City);
    }

    [TestMethod]
    [DataRow(-1)]
    [DataRow(101)]
    public async Task ExecuteAsync_PresenceOutOfRange_IsRefusedAndTheAmbienceStays(int presence)
    {
        var trip = _world.AddTripOfMyGroup();

        (await Execute(_world.Me, trip.Id, Backdrop.City, presence))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.BACKDROP_PRESENCE_FIELD, TripsErrors.OUT_OF_RANGE));

        _world.Trips.Find(trip.Id)!.Ambience.Should().Be(TripAmbience.Default);
    }

    [TestMethod]
    [DataRow(0)]
    [DataRow(999)]
    public async Task ExecuteAsync_ImageOutOfTheCollection_IsRefusedAndTheAmbienceStays(int backdrop)
    {
        var trip = _world.AddTripOfMyGroup();

        (await Execute(_world.Me, trip.Id, (Backdrop)backdrop, 60))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.BACKDROP_FIELD, TripsErrors.MALFORMED));

        _world.Trips.Find(trip.Id)!.Ambience.Should().Be(TripAmbience.Default);
    }

    [TestMethod]
    [DataRow(60)]
    [DataRow(101)]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesTripNotFoundWhateverTheAmbience(int presence)
    {
        var trip = _world.AddTripOfMyGroup();

        (await Execute(_world.MemberC, trip.Id, Backdrop.City, presence)).ShouldFailWith(TripsErrors.TripNotFound);

        _world.Trips.Find(trip.Id)!.Ambience.Should().Be(TripAmbience.Default);
    }

    [TestMethod]
    public async Task ExecuteAsync_TripDeletedMeanwhile_ReceivesTripNotFound()
    {
        var trip = _world.AddTripOfMyGroup();
        var trips = new ChangingTripRepository(_world.Trips)
        {
            AfterNextFind = () => _world.Trips.DeleteAsync(trip.Id, CancellationToken.None),
        };

        (await Execute(_world.Me, trip.Id, Backdrop.City, 30, trips)).ShouldFailWith(TripsErrors.TripNotFound);
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Trip>> Execute(UserId caller, TripId id, Backdrop backdrop, int presence, ITripRepository? trips = null) =>
        new ChangeTripAmbience(trips ?? _world.Trips, _world.Groups)
            .ExecuteAsync(new ChangeTripAmbience.Command(caller, id, Picture: null, backdrop, presence), CancellationToken.None);

    #endregion Private Methods
}
