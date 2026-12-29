using AwesomeAssertions;

using Google.Protobuf;
using Google.Protobuf.Collections;
using Google.Protobuf.WellKnownTypes;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Tests.Support;
using Voyager.GroupServer.Api;
using Voyager.GroupServer.Authentication;

using static Voyager.GroupServer.Tests.TripsServer;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The images of the wishes over gRPC (proto/voyager/trips/v1/wish_images.proto): each call reaches its use case, and the
/// messages and the refusals say what the core did. The rules themselves are tested in Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class WishImageGrpcServiceTests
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
    public async Task WholeLifeOfAnImage_IsShownOnTheBoard()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var imageId = NewId();

        await AddAsync(server, wishId, imageId);
        await AddAsync(server, wishId, imageId);
        var board = await BoardAsync(server, tripId);
        var expected = new WishImage
        {
            ImageId = imageId,
            Width = 640,
            Height = 480,
            AddedByMe = true,
            AuthorName = DevelopmentIdentity.DISPLAY_NAME,
            AddedAt = Timestamp.FromDateTimeOffset(Now.ToDateTimeOffset()),
        };
        ImagesOf(board).Should().Equal(expected);
        board.FileVolume.Should().Be(
            new TripFileVolume { UsedBytes = _image.Length + _thumbnail.Length, MaximumBytes = 500 * 1024 * 1024 });

        await CaptionAsync(server, wishId, imageId, "The beach");
        ImagesOf(await BoardAsync(server, tripId)).Should().Equal(new WishImage(expected) { Caption = "The beach" });

        (await GetAsync(server, wishId, imageId, WishImageSize.Full)).Should().Equal(_image);
        (await GetAsync(server, wishId, imageId, WishImageSize.Thumbnail)).Should().Equal(_thumbnail);

        await RemoveAsync(server, wishId, imageId);
        board = await BoardAsync(server, tripId);
        ImagesOf(board).Should().BeEmpty();
        board.FileVolume.UsedBytes.Should().Be(0);
    }

    [TestMethod]
    public async Task AddWishImage_HeaviestImage_GoesThrough()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var imageId = NewId();
        var image = WebPBuilder.Image(2048, 2048, bytes: (2 * 1024 * 1024) - 20);

        await AddAsync(server, wishId, imageId, image, WebPBuilder.Image(320, 320, bytes: (100 * 1024) - 20));

        (await GetAsync(server, wishId, imageId, WishImageSize.Full)).Should().Equal(image);
    }

    [TestMethod]
    public async Task AddWishImage_FileRefused_SaysTheFieldAndTheReason()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var located = WebPBuilder.File(WebPBuilder.Header(0x08), WebPBuilder.Drawing());
        (byte[] Image, byte[] Thumbnail, string Reason, string Field)[] refused =
        [
            ([], _thumbnail, "IMAGE_NOT_AN_IMAGE", "image"),
            (new byte[(2 * 1024 * 1024) + 1], _thumbnail, "IMAGE_TOO_LARGE", "image"),
            (WebPBuilder.Image(2049, 1), _thumbnail, "IMAGE_OUT_OF_RANGE", "image"),
            (located, _thumbnail, "IMAGE_HAS_HIDDEN_DATA", "image"),
            (_image, _image, "THUMBNAIL_OUT_OF_RANGE", "thumbnail"),
        ];

        foreach (var (image, thumbnail, reason, field) in refused)
        {
            var info = await ShouldBeRefusedAsync(
                () => AddAsync(server, wishId, NewId(), image, thumbnail), StatusCode.InvalidArgument, reason);
            info.Metadata.Should().Contain(Refusal.FIELD_METADATA, field);
        }
    }

    [TestMethod]
    [DataRow("", "ID_REQUIRED")]
    [DataRow("not-a-uuid", "ID_MALFORMED")]
    public async Task AddWishImage_InvalidIdentifier_IsRefused(string id, string reason)
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        await ShouldBeRefusedAsync(() => AddAsync(server, wishId, id), StatusCode.InvalidArgument, reason);
    }

    [TestMethod]
    public async Task AddWishImage_EleventhOrIdentifierOfAnother_IsRefused()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var imageId = NewId();
        await AddAsync(server, wishId, imageId);
        await ShouldBeRefusedAsync(
            () => AddAsync(server, wishId, imageId, WebPBuilder.Image(seed: 1)), StatusCode.AlreadyExists, "ID_ALREADY_USED");

        for (var count = 1; count < 10; count++)
        {
            await AddAsync(server, wishId, NewId());
        }

        await ShouldBeRefusedAsync(
            () => AddAsync(server, wishId, NewId()), StatusCode.FailedPrecondition, "TOO_MANY_IMAGES");
    }

    [TestMethod]
    public async Task CaptionAndGet_InvalidValue_AreRefusedOnTheField()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var imageId = NewId();
        await AddAsync(server, wishId, imageId);

        var caption = await ShouldBeRefusedAsync(
            () => CaptionAsync(server, wishId, imageId, new string('a', 101)), StatusCode.InvalidArgument, "CAPTION_TOO_LONG");
        caption.Metadata.Should().Contain(Refusal.FIELD_METADATA, "caption");
        await ShouldBeRefusedAsync(
            () => GetAsync(server, wishId, imageId, WishImageSize.Unspecified), StatusCode.InvalidArgument, "SIZE_MALFORMED");
    }

    [TestMethod]
    [DataRow(UNKNOWN_ID)]
    [DataRow("not-a-uuid")]
    public async Task Calls_UnknownImage_AreRefusedAsImageNotFound(string imageId)
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        Func<Task>[] calls =
        [
            () => CaptionAsync(server, wishId, imageId, "The beach"),
            () => GetAsync(server, wishId, imageId, WishImageSize.Full),
            () => RemoveAsync(server, wishId, imageId),
        ];
        foreach (var call in calls)
        {
            await ShouldBeRefusedAsync(call, StatusCode.NotFound, "IMAGE_NOT_FOUND");
        }
    }

    [TestMethod]
    [DataRow("another group", DisplayName = "a wish of another group")]
    [DataRow("not-a-uuid", DisplayName = "not a UUID")]
    [DataRow(UNKNOWN_ID, DisplayName = "an unknown wish")]
    public async Task EveryCall_WishTheCallerDoesNotSee_IsRefusedAsWishNotFound(string id)
    {
        using var server = new TripsServer();
        var foreign = server.SeedWishOfSomeoneElse(OTHER_GROUP).WishId;
        var wishId = id == "another group" ? foreign : id;

        Func<Task>[] calls =
        [
            () => AddAsync(server, wishId, NewId()),
            () => CaptionAsync(server, wishId, NewId(), "The beach"),
            () => GetAsync(server, wishId, NewId(), WishImageSize.Full),
            () => RemoveAsync(server, wishId, NewId()),
        ];
        foreach (var call in calls)
        {
            await ShouldBeRefusedAsync(call, StatusCode.NotFound, "WISH_NOT_FOUND");
        }
    }

    #endregion Public Methods

    #region Private Methods

    private static async Task AddAsync(
        TripsServer server,
        string wishId,
        string imageId,
        byte[]? image = null,
        byte[]? thumbnail = null) =>
        await server.WishImages.AddWishImageAsync(new()
        {
            WishId = wishId,
            ImageId = imageId,
            Image = ByteString.CopyFrom(image ?? _image),
            Thumbnail = ByteString.CopyFrom(thumbnail ?? _thumbnail),
        });

    private static async Task<GetWishBoardResponse> BoardAsync(TripsServer server, string tripId) =>
        await server.WishBoard.GetWishBoardAsync(new GetWishBoardRequest { TripId = tripId });

    private static async Task CaptionAsync(TripsServer server, string wishId, string imageId, string caption) =>
        await server.WishImages.CaptionWishImageAsync(new() { WishId = wishId, ImageId = imageId, Caption = caption });

    private static async Task<byte[]> GetAsync(TripsServer server, string wishId, string imageId, WishImageSize size) =>
        (await server.WishImages.GetWishImageAsync(new() { WishId = wishId, ImageId = imageId, Size = size }))
        .Content.ToByteArray();

    private static RepeatedField<WishImage> ImagesOf(GetWishBoardResponse board) =>
        board.Columns.SelectMany(column => column.Wishes).Should().ContainSingle().Subject.Images;

    private static async Task RemoveAsync(TripsServer server, string wishId, string imageId) =>
        await server.WishImages.RemoveWishImageAsync(new() { WishId = wishId, ImageId = imageId });

    #endregion Private Methods
}
