using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

/// <summary>
/// Adding, listing, reading, choosing and removing the pictures of a trip: who may, and what is refused. What the storage
/// does with them is in <see cref="Contracts.TripPictureRepositoryContract"/>.
/// </summary>
[TestClass]
public sealed class TripPictureUseCasesTests
{
    #region Fields

    private static readonly byte[] _image = WebPBuilder.Image();
    private static readonly byte[] _thumbnail = WebPBuilder.Image(32, 24);

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task AnyMemberOfTheGroup_AddsReadsChoosesAndRemoves()
    {
        var trip = _world.AddTripOfMyGroup();
        var id = TripPictureId.New();

        (await AddAsync(_world.Me, trip.Id, id)).IsSuccess.Should().BeTrue();

        var view = (await ListAsync(_world.MemberB, trip.Id)).ShouldSucceed();
        var picture = view.Pictures.All.Should().ContainSingle().Subject;
        picture.Id.Should().Be(id);
        picture.AuthorId.Should().Be(_world.Me);
        picture.CreatedAt.Should().Be(_world.Clock.GetCurrentInstant());
        view.FileVolume.UsedBytes.Should().Be(_image.Length + _thumbnail.Length);
        (await GetAsync(_world.MemberB, trip.Id, id, ImageSize.Full)).ShouldSucceed().ToArray().Should().Equal(_image);
        (await GetAsync(_world.MemberB, trip.Id, id, ImageSize.Thumbnail)).ShouldSucceed().ToArray().Should().Equal(_thumbnail);

        (await ChooseAsync(_world.MemberB, trip.Id, id, 40)).ShouldSucceed()
            .Ambience.Should().Be(TripAmbience.Restore(Backdrop.Sea, id, 40));

        (await RemoveAsync(_world.MemberB, trip.Id, id)).ShouldSucceed()
            .Ambience.Should().Be(TripAmbience.Restore(Backdrop.Sea, null, 40));
        (await ListAsync(_world.Me, trip.Id)).ShouldSucceed().Pictures.All.Should().BeEmpty();
    }

    [TestMethod]
    public async Task MemberOfAnotherGroup_ReceivesTripNotFoundEachTime_AndNothingChanges()
    {
        var trip = _world.AddTripOfMyGroup();
        var id = TripPictureId.New();
        await AddAsync(_world.Me, trip.Id, id);

        (await AddAsync(_world.MemberC, trip.Id, TripPictureId.New())).ShouldFailWith(TripsErrors.TripNotFound);
        (await ListAsync(_world.MemberC, trip.Id)).ShouldFailWith(TripsErrors.TripNotFound);
        (await GetAsync(_world.MemberC, trip.Id, id, ImageSize.Full)).ShouldFailWith(TripsErrors.TripNotFound);
        (await ChooseAsync(_world.MemberC, trip.Id, id)).ShouldFailWith(TripsErrors.TripNotFound);
        (await RemoveAsync(_world.MemberC, trip.Id, id)).ShouldFailWith(TripsErrors.TripNotFound);

        _world.Trips.PicturesOf(trip.Id).All.Should().ContainSingle();
        _world.Trips.Find(trip.Id)!.Ambience.Should().Be(TripAmbience.Default);
    }

    [TestMethod]
    public async Task Add_ImageThatHoldsAPosition_IsRefusedAndNothingIsKept()
    {
        var trip = _world.AddTripOfMyGroup();
        var located = WebPBuilder.File(WebPBuilder.Header(0x08), WebPBuilder.Drawing());

        (await AddAsync(_world.Me, trip.Id, TripPictureId.New(), located))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.IMAGE_FIELD, TripsErrors.HAS_HIDDEN_DATA));

        _world.Trips.PicturesOf(trip.Id).All.Should().BeEmpty();
    }

    [TestMethod]
    public async Task Add_EmptyIdentifier_IsRefused()
    {
        var trip = _world.AddTripOfMyGroup();

        (await AddAsync(_world.Me, trip.Id, new TripPictureId(Guid.Empty)))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.ID_FIELD, TripsErrors.REQUIRED));
    }

    [TestMethod]
    [DataRow(-1)]
    [DataRow(101)]
    public async Task Choose_PresenceOutOfRange_IsRefusedAndTheAmbienceStays(int presence)
    {
        var trip = _world.AddTripOfMyGroup();
        var id = TripPictureId.New();
        await AddAsync(_world.Me, trip.Id, id);

        (await ChooseAsync(_world.Me, trip.Id, id, presence))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.BACKDROP_PRESENCE_FIELD, TripsErrors.OUT_OF_RANGE));

        _world.Trips.Find(trip.Id)!.Ambience.Should().Be(TripAmbience.Default);
    }

    [TestMethod]
    public async Task Choose_RemovedByAnotherMemberMeanwhile_IsRefusedAsPictureNotFound()
    {
        var trip = _world.AddTripOfMyGroup();
        var id = TripPictureId.New();
        await AddAsync(_world.Me, trip.Id, id);
        var trips = new ChangingTripRepository(_world.Trips)
        {
            AfterNextFind = () => _world.Pictures.RemoveAsync(trip.Id, id, CancellationToken.None),
        };

        (await ChooseAsync(_world.Me, trip.Id, id, trips: trips)).ShouldFailWith(TripsErrors.PictureNotFound);

        _world.Trips.Find(trip.Id)!.Ambience.Should().Be(TripAmbience.Default);
    }

    [TestMethod]
    public void Add_RoomLeftToTheByte_DecidesOnTheWeightOfAllTheFiles()
    {
        var files = WebPBuilder.Files();
        var picture = TripPicture.Create(TripPictureId.New(), _world.Me, _world.Clock.GetCurrentInstant(), files).Value;
        var room = TripFileVolume.MAXIMUM_BYTES - files.ByteCount;

        TripPictures.None.Add(picture, new TripFileVolume(room)).ShouldSucceed().All.Should().ContainSingle();
        TripPictures.None.Add(picture, new TripFileVolume(room + 1)).ShouldFailWith(TripsErrors.NoRoomLeft);
    }

    [TestMethod]
    public async Task GetWishBoard_CountsThePicturesInTheFilesOfTheTrip()
    {
        var trip = _world.AddTripOfMyGroup();
        await AddAsync(_world.Me, trip.Id, TripPictureId.New());

        var board = await new GetWishBoard(_world.Wishes, _world.Trips, _world.Pictures, _world.Groups)
            .ExecuteAsync(new GetWishBoard.Command(_world.Me, trip.Id), CancellationToken.None);

        board.ShouldSucceed().FileVolume.UsedBytes.Should().Be(_image.Length + _thumbnail.Length);
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Unit>> AddAsync(UserId caller, TripId trip, TripPictureId id, byte[]? image = null) =>
        new AddTripPicture(_world.Pictures, _world.Trips, _world.Groups, _world.Clock).ExecuteAsync(
            new AddTripPicture.Command(caller, trip, id, image ?? _image, _thumbnail), CancellationToken.None);

    private Task<Result<Trip>> ChooseAsync(
        UserId caller,
        TripId trip,
        TripPictureId id,
        int presence = 60,
        ITripRepository? trips = null) =>
        new ChangeTripAmbience(trips ?? _world.Trips, _world.Groups).ExecuteAsync(
            new ChangeTripAmbience.Command(caller, trip, id, default, presence), CancellationToken.None);

    private Task<Result<ReadOnlyMemory<byte>>> GetAsync(UserId caller, TripId trip, TripPictureId id, ImageSize size) =>
        new GetTripPicture(_world.Pictures, _world.Trips, _world.Groups).ExecuteAsync(
            new GetTripPicture.Command(caller, trip, id, size), CancellationToken.None);

    private Task<Result<TripPicturesView>> ListAsync(UserId caller, TripId trip) =>
        new ListTripPictures(_world.Pictures, _world.Trips, _world.Groups).ExecuteAsync(
            new ListTripPictures.Command(caller, trip), CancellationToken.None);

    private Task<Result<Trip>> RemoveAsync(UserId caller, TripId trip, TripPictureId id) =>
        new RemoveTripPicture(_world.Pictures, _world.Trips, _world.Groups).ExecuteAsync(
            new RemoveTripPicture.Command(caller, trip, id), CancellationToken.None);

    #endregion Private Methods
}
