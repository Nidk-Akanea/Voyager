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
/// The files attached to the wishes over gRPC (proto/voyager/trips/v1/wish_attachments.proto): each call reaches its
/// use case, and the messages and the refusals say what the core did. The rules themselves are tested in
/// Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class WishAttachmentGrpcServiceTests
{
    #region Fields

    private const int MEBIBYTE = 1024 * 1024;

    // A group the caller is not a member of.
    private const string OTHER_GROUP = "01960000-0000-7000-8000-0000000000aa";
    private const string UNKNOWN_ID = "01960000-0000-7000-8000-0000000000ff";

    private static readonly byte[] _pdf = PdfBuilder.Bytes();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task WholeLifeOfAFile_IsShownOnTheBoard()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var attachmentId = NewId();

        await AddAsync(server, wishId, attachmentId);
        await AddAsync(server, wishId, attachmentId);
        var board = await BoardAsync(server, tripId);
        var expected = new WishAttachment
        {
            AttachmentId = attachmentId,
            Name = "programme.pdf",
            ByteCount = _pdf.Length,
            AddedByMe = true,
            AuthorName = DevelopmentIdentity.DISPLAY_NAME,
            AddedAt = Timestamp.FromDateTimeOffset(Now.ToDateTimeOffset()),
        };
        AttachmentsOf(board).Should().Equal(expected);
        board.FileVolume.UsedBytes.Should().Be(_pdf.Length);

        await RenameAsync(server, wishId, attachmentId, "Prices");
        AttachmentsOf(await BoardAsync(server, tripId))
            .Should().Equal(new WishAttachment(expected) { Name = "Prices" });
        var saved = await GetAsync(server, wishId, attachmentId);
        (saved.Name, saved.Content).Should().Be(("Prices", ByteString.CopyFrom(_pdf)));

        await RemoveAsync(server, wishId, attachmentId);
        AttachmentsOf(await BoardAsync(server, tripId)).Should().BeEmpty();
    }

    [TestMethod]
    public async Task AddWishAttachment_HeaviestFile_GoesThroughBothWays()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var attachmentId = NewId();
        var file = PdfBuilder.Bytes(bytes: 10 * MEBIBYTE);

        await AddAsync(server, wishId, attachmentId, file);

        (await GetAsync(server, wishId, attachmentId)).Content.Span.SequenceEqual(file).Should().BeTrue();
    }

    [TestMethod]
    public async Task AddWishAttachment_FileRefused_SaysTheFieldAndTheReason()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        (byte[] File, string Name, string Reason, string Field)[] refused =
        [
            ([], "programme.pdf", "ATTACHMENT_NOT_A_PDF", "attachment"),
            ("MZ a program"u8.ToArray(), "programme.pdf", "ATTACHMENT_NOT_A_PDF", "attachment"),
            (PdfBuilder.Bytes(bytes: (10 * MEBIBYTE) + 1), "programme.pdf", "ATTACHMENT_TOO_LARGE", "attachment"),
            (_pdf, " ", "ATTACHMENT_NAME_REQUIRED", "attachment-name"),
        ];

        foreach (var (file, name, reason, field) in refused)
        {
            var info = await ShouldBeRefusedAsync(
                () => AddAsync(server, wishId, NewId(), file, name), StatusCode.InvalidArgument, reason);
            info.Metadata.Should().Contain(Refusal.FIELD_METADATA, field);
        }
    }

    [TestMethod]
    public async Task AddWishAttachment_FileOfTwelveMebibytes_IsNotRead()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        var add = () => AddAsync(server, wishId, NewId(), PdfBuilder.Bytes(bytes: 12 * MEBIBYTE));

        (await add.Should().ThrowAsync<RpcException>()).Which.StatusCode.Should().Be(StatusCode.ResourceExhausted);
        AttachmentsOf(await BoardAsync(server, tripId)).Should().BeEmpty();
    }

    [TestMethod]
    public async Task OtherServices_RequestAsHeavy_IsStillNotRead()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        var add = async () => await server.WishImages.AddWishImageAsync(
            new() { WishId = wishId, ImageId = NewId(), Image = ByteString.CopyFrom(new byte[5 * MEBIBYTE]) });

        (await add.Should().ThrowAsync<RpcException>()).Which.StatusCode.Should().Be(StatusCode.ResourceExhausted);
    }

    [TestMethod]
    [DataRow("", "ID_REQUIRED")]
    [DataRow("not-a-uuid", "ID_MALFORMED")]
    public async Task AddWishAttachment_InvalidIdentifier_IsRefused(string id, string reason)
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        await ShouldBeRefusedAsync(() => AddAsync(server, wishId, id), StatusCode.InvalidArgument, reason);
    }

    [TestMethod]
    public async Task AddWishAttachment_SixthOrIdentifierOfAnother_IsRefused()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var attachmentId = NewId();
        await AddAsync(server, wishId, attachmentId);
        await ShouldBeRefusedAsync(
            () => AddAsync(server, wishId, attachmentId, PdfBuilder.Bytes(seed: 1)),
            StatusCode.AlreadyExists,
            "ID_ALREADY_USED");

        for (var count = 1; count < 5; count++)
        {
            await AddAsync(server, wishId, NewId());
        }

        await ShouldBeRefusedAsync(
            () => AddAsync(server, wishId, NewId()), StatusCode.FailedPrecondition, "TOO_MANY_ATTACHMENTS");
    }

    [TestMethod]
    public async Task RenameWishAttachment_NameTooLong_IsRefusedOnTheField()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var attachmentId = NewId();
        await AddAsync(server, wishId, attachmentId);

        var info = await ShouldBeRefusedAsync(
            () => RenameAsync(server, wishId, attachmentId, new string('a', 101)),
            StatusCode.InvalidArgument,
            "ATTACHMENT_NAME_TOO_LONG");

        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "attachment-name");
    }

    [TestMethod]
    [DataRow(UNKNOWN_ID)]
    [DataRow("not-a-uuid")]
    public async Task Calls_UnknownFile_AreRefusedAsAttachmentNotFound(string attachmentId)
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        Func<Task>[] calls =
        [
            () => RenameAsync(server, wishId, attachmentId, "Prices"),
            () => GetAsync(server, wishId, attachmentId),
            () => RemoveAsync(server, wishId, attachmentId),
        ];
        foreach (var call in calls)
        {
            await ShouldBeRefusedAsync(call, StatusCode.NotFound, "ATTACHMENT_NOT_FOUND");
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
            () => RenameAsync(server, wishId, NewId(), "Prices"),
            () => GetAsync(server, wishId, NewId()),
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
        string attachmentId,
        byte[]? file = null,
        string name = "programme.pdf") =>
        await server.WishAttachments.AddWishAttachmentAsync(new()
        {
            WishId = wishId,
            AttachmentId = attachmentId,
            FileName = name,
            Attachment = ByteString.CopyFrom(file ?? _pdf),
        });

    private static RepeatedField<WishAttachment> AttachmentsOf(GetWishBoardResponse board) =>
        board.Columns.SelectMany(column => column.Wishes).Should().ContainSingle().Subject.Attachments;

    private static async Task<GetWishBoardResponse> BoardAsync(TripsServer server, string tripId) =>
        await server.WishBoard.GetWishBoardAsync(new GetWishBoardRequest { TripId = tripId });

    private static async Task<GetWishAttachmentResponse> GetAsync(
        TripsServer server,
        string wishId,
        string attachmentId) =>
        await server.WishAttachments.GetWishAttachmentAsync(new() { WishId = wishId, AttachmentId = attachmentId });

    private static async Task RemoveAsync(TripsServer server, string wishId, string attachmentId) =>
        await server.WishAttachments.RemoveWishAttachmentAsync(new() { WishId = wishId, AttachmentId = attachmentId });

    private static async Task RenameAsync(TripsServer server, string wishId, string attachmentId, string name) =>
        await server.WishAttachments.RenameWishAttachmentAsync(
            new() { WishId = wishId, AttachmentId = attachmentId, Name = name });

    #endregion Private Methods
}
