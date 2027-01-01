using AwesomeAssertions;

using Google.Protobuf;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Tests.Support;
using Voyager.GroupServer.Api;

using static Voyager.GroupServer.Tests.TripsServer;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The pictures of the trips over gRPC (proto/voyager/trips/v1/trip_pictures.proto): each call reaches its use case, and
/// the messages and the refusals say what the core did. The rules themselves are tested in Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class TripPictureGrpcServiceTests
{
    #region Fields

    // A group the caller is not a member of.
    private const string OTHER_GROUP = "01960000-0000-7000-8000-0000000000aa";
    private const string UNKNOWN_ID = "01960000-0000-7000-8000-0000000000ff";

    private static readonly byte[] _image = WebPBuilder.Image();
    private static readonly byte[] _thumbnail = WebPBuilder.Image(32, 24);

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task WholeLifeOfAPicture_IsBehindTheTripUntilItIsRemoved()
    {
        using var server = new TripsServer();
        var trip = await server.CreateTripAsync();
        var pictureId = NewId();

        await AddAsync(server, trip.TripId, pictureId);
        await AddAsync(server, trip.TripId, pictureId);
        var list = await ListAsync(server, trip.TripId);
        list.Should().Be(new ListTripPicturesResponse
        {
            Pictures = { new TripPicture { PictureId = pictureId } },
            FileVolume = new() { UsedBytes = _image.Length + _thumbnail.Length, MaximumBytes = 500 * 1024 * 1024 },
        });
        (await GetAsync(server, trip.TripId, pictureId, WishImageSize.Full)).Should().Equal(_image);
        (await GetAsync(server, trip.TripId, pictureId, WishImageSize.Thumbnail)).Should().Equal(_thumbnail);

        // The app may leave the image of the collection out.
        var chosen = await ChooseAsync(server, trip.TripId, pictureId);
        chosen.Ambience.Should().Be(new TripAmbience { Backdrop = Backdrop.Sea, PictureId = pictureId, Presence = 40 });

        var removed = await server.TripPictures.RemoveTripPictureAsync(new() { TripId = trip.TripId, PictureId = pictureId });
        removed.Trip.Should().Be(new Trip(trip) { Ambience = new() { Backdrop = Backdrop.Sea, Presence = 40 } });
        (await ListAsync(server, trip.TripId)).Pictures.Should().BeEmpty();
    }

    [TestMethod]
    public async Task AddTripPicture_FileRefused_SaysTheFieldAndTheReason()
    {
        using var server = new TripsServer();
        var tripId = (await server.CreateTripAsync()).TripId;
        var located = WebPBuilder.File(WebPBuilder.Header(0x08), WebPBuilder.Drawing());

        var info = await ShouldBeRefusedAsync(
            () => AddAsync(server, tripId, NewId(), located), StatusCode.InvalidArgument, "IMAGE_HAS_HIDDEN_DATA");
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "image");
        await ShouldBeRefusedAsync(
            () => AddAsync(server, tripId, "not-a-uuid"), StatusCode.InvalidArgument, "ID_MALFORMED");
    }

    [TestMethod]
    public async Task AddTripPicture_SixthOrIdentifierOfAnother_IsRefused()
    {
        using var server = new TripsServer();
        var tripId = (await server.CreateTripAsync()).TripId;
        var pictureId = NewId();
        await AddAsync(server, tripId, pictureId);
        await ShouldBeRefusedAsync(
            () => AddAsync(server, tripId, pictureId, WebPBuilder.Image(seed: 1)), StatusCode.AlreadyExists, "ID_ALREADY_USED");

        for (var count = 1; count < 5; count++)
        {
            await AddAsync(server, tripId, NewId());
        }

        await ShouldBeRefusedAsync(
            () => AddAsync(server, tripId, NewId()), StatusCode.FailedPrecondition, "TOO_MANY_PICTURES");
    }

    [TestMethod]
    [DataRow(UNKNOWN_ID)]
    [DataRow("not-a-uuid")]
    public async Task Calls_UnknownPicture_AreRefusedAsPictureNotFound(string pictureId)
    {
        using var server = new TripsServer();
        var tripId = (await server.CreateTripAsync()).TripId;

        Func<Task>[] calls =
        [
            () => ChooseAsync(server, tripId, pictureId),
            () => GetAsync(server, tripId, pictureId, WishImageSize.Full),
            async () => await server.TripPictures.RemoveTripPictureAsync(new() { TripId = tripId, PictureId = pictureId }),
        ];
        foreach (var call in calls)
        {
            await ShouldBeRefusedAsync(call, StatusCode.NotFound, "PICTURE_NOT_FOUND");
        }
    }

    [TestMethod]
    public async Task EveryCall_TripOfAnotherGroup_IsRefusedAsTripNotFound()
    {
        using var server = new TripsServer();
        var tripId = server.SeedWishOfSomeoneElse(OTHER_GROUP).TripId;

        Func<Task>[] calls =
        [
            () => AddAsync(server, tripId, NewId()),
            () => ListAsync(server, tripId),
            () => ChooseAsync(server, tripId, NewId()),
            () => GetAsync(server, tripId, NewId(), WishImageSize.Full),
            async () => await server.TripPictures.RemoveTripPictureAsync(new() { TripId = tripId, PictureId = NewId() }),
        ];
        foreach (var call in calls)
        {
            await ShouldBeRefusedAsync(call, StatusCode.NotFound, "TRIP_NOT_FOUND");
        }
    }

    #endregion Public Methods

    #region Private Methods

    private static async Task AddAsync(TripsServer server, string tripId, string pictureId, byte[]? image = null) =>
        await server.TripPictures.AddTripPictureAsync(new()
        {
            TripId = tripId,
            PictureId = pictureId,
            Image = ByteString.CopyFrom(image ?? _image),
            Thumbnail = ByteString.CopyFrom(_thumbnail),
        });

    private static async Task<Trip> ChooseAsync(TripsServer server, string tripId, string pictureId) =>
        (await server.Trips.ChangeTripAmbienceAsync(
            new() { TripId = tripId, Ambience = new() { PictureId = pictureId, Presence = 40 } })).Trip;

    private static async Task<byte[]> GetAsync(TripsServer server, string tripId, string pictureId, WishImageSize size) =>
        (await server.TripPictures.GetTripPictureAsync(new() { TripId = tripId, PictureId = pictureId, Size = size }))
        .Content.ToByteArray();

    private static async Task<ListTripPicturesResponse> ListAsync(TripsServer server, string tripId) =>
        await server.TripPictures.ListTripPicturesAsync(new() { TripId = tripId });

    #endregion Private Methods
}
