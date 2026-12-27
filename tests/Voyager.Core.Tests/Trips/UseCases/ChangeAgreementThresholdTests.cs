using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

[TestClass]
public sealed class ChangeAgreementThresholdTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ExecuteAsync_AnyMemberOfTheGroup_ChangesTheThresholdForAll()
    {
        var trip = _world.AddTripOfMyGroup();

        (await Execute(_world.MemberB, trip.Id, 80)).ShouldSucceed().AgreementThreshold.Should().Be(80);

        _world.Trips.Find(trip.Id)!.AgreementThreshold.Should().Be(80);
    }

    [TestMethod]
    public async Task ExecuteAsync_RenamedByAnotherMemberMeanwhile_KeepsBothChanges()
    {
        var trip = _world.AddTripOfMyGroup();
        var trips = new ChangingTripRepository(_world.Trips)
        {
            AfterNextFind = () => _world.Trips.RenameAsync(trip.Id, "Brittany 2027", CancellationToken.None),
        };

        var changed = (await Execute(_world.Me, trip.Id, 80, trips)).ShouldSucceed();

        changed.Name.Should().Be("Brittany 2027");
        changed.AgreementThreshold.Should().Be(80);
    }

    [TestMethod]
    [DataRow(0)]
    [DataRow(101)]
    public async Task ExecuteAsync_OutOfRange_IsRefusedAndTheThresholdStays(int threshold)
    {
        var trip = _world.AddTripOfMyGroup();

        (await Execute(_world.Me, trip.Id, threshold))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.AGREEMENT_THRESHOLD_FIELD, TripsErrors.OUT_OF_RANGE));

        _world.Trips.Find(trip.Id)!.AgreementThreshold.Should().Be(60);
    }

    [TestMethod]
    [DataRow(80)]
    [DataRow(0)]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesTripNotFoundWhateverTheThreshold(int threshold)
    {
        var trip = _world.AddTripOfMyGroup();

        (await Execute(_world.MemberC, trip.Id, threshold)).ShouldFailWith(TripsErrors.TripNotFound);

        _world.Trips.Find(trip.Id)!.AgreementThreshold.Should().Be(60);
    }

    [TestMethod]
    public async Task ExecuteAsync_TripDeletedMeanwhile_ReceivesTripNotFound()
    {
        var trip = _world.AddTripOfMyGroup();
        var trips = new ChangingTripRepository(_world.Trips)
        {
            AfterNextFind = () => _world.Trips.DeleteAsync(trip.Id, CancellationToken.None),
        };

        (await Execute(_world.Me, trip.Id, 80, trips)).ShouldFailWith(TripsErrors.TripNotFound);
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Trip>> Execute(UserId caller, TripId id, int threshold, ITripRepository? trips = null) =>
        new ChangeAgreementThreshold(trips ?? _world.Trips, _world.Groups)
            .ExecuteAsync(new ChangeAgreementThreshold.Command(caller, id, threshold), CancellationToken.None);

    #endregion Private Methods
}
