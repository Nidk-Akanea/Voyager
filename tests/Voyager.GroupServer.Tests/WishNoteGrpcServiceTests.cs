using AwesomeAssertions;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.GroupServer.Api;

using static Voyager.GroupServer.Tests.TripsServer;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The note of the wishes over gRPC (proto/voyager/trips/v1/wishes.proto): the call reaches its use case, and the messages
/// and the refusals say what the core did. The rules themselves are tested in Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class WishNoteGrpcServiceTests
{
    #region Fields

    // A group the caller is not a member of.
    private const string OTHER_GROUP = "01960000-0000-7000-8000-0000000000aa";

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ChangeWishNote_ThenRemoved_IsShownOnTheBoardAsSent()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var note = new FormattedText
        {
            Blocks =
            {
                new FormattedBlock
                {
                    Kind = FormattedBlockKind.Paragraph,
                    Runs = { new FormattedRun { Text = "Bring " }, new FormattedRun { Text = "shoes", Bold = true, Italic = true } },
                },
                new FormattedBlock { Kind = FormattedBlockKind.BulletItem, Runs = { new FormattedRun { Text = "One", Italic = true } } },
                new FormattedBlock { Kind = FormattedBlockKind.NumberedItem, Runs = { new FormattedRun { Text = "Two", Bold = true } } },
            },
        };

        await ChangeAsync(server, wishId, note, 0);
        var wish = await WishAsync(server, tripId);
        wish.FormattedNote.Should().Be(note);
        wish.NoteVersion.Should().Be(1);
        wish.Note.Should().Be("Bring shoes\nOne\nTwo");

        await ChangeAsync(server, wishId, note: null, 1);
        wish = await WishAsync(server, tripId);
        wish.FormattedNote.Should().BeNull();
        wish.NoteVersion.Should().Be(2);
        wish.Note.Should().BeEmpty();
    }

    [TestMethod]
    public async Task ChangeWishNote_ChangedSinceItWasRead_IsRefusedAsOutdated()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        await ChangeAsync(server, wishId, Paragraph("Theirs"), 0);

        await ShouldBeRefusedAsync(
            () => ChangeAsync(server, wishId, Paragraph("Mine"), 0), StatusCode.Aborted, "NOTE_CHANGED");

        (await WishAsync(server, tripId)).Note.Should().Be("Theirs");
    }

    [TestMethod]
    [DataRow(5001, FormattedBlockKind.Paragraph, "NOTE_TOO_LONG")]
    [DataRow(1, FormattedBlockKind.Unspecified, "NOTE_MALFORMED")]
    [DataRow(1, (FormattedBlockKind)9, "NOTE_MALFORMED")]
    public async Task ChangeWishNote_Invalid_IsRefusedOnTheField(int length, FormattedBlockKind kind, string reason)
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        var info = await ShouldBeRefusedAsync(
            () => ChangeAsync(server, wishId, Paragraph(new string('a', length), kind), 0), StatusCode.InvalidArgument, reason);

        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "note");
    }

    [TestMethod]
    public async Task ChangeWishNote_WishOfAnotherGroup_IsRefusedAsWishNotFound()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(OTHER_GROUP);

        await ShouldBeRefusedAsync(
            () => ChangeAsync(server, wishId, Paragraph("Mine"), 0), StatusCode.NotFound, "WISH_NOT_FOUND");
    }

    #endregion Public Methods

    #region Private Methods

    private static async Task ChangeAsync(TripsServer server, string wishId, FormattedText? note, int readVersion) =>
        await server.Wishes.ChangeWishNoteAsync(new() { WishId = wishId, Note = note, ReadVersion = readVersion });

    private static FormattedText Paragraph(string text, FormattedBlockKind kind = FormattedBlockKind.Paragraph) =>
        new() { Blocks = { new FormattedBlock { Kind = kind, Runs = { new FormattedRun { Text = text } } } } };

    private static async Task<Wish> WishAsync(TripsServer server, string tripId)
    {
        var board = await server.WishBoard.GetWishBoardAsync(new GetWishBoardRequest { TripId = tripId });
        return board.Columns.SelectMany(column => column.Wishes).Should().ContainSingle().Subject;
    }

    #endregion Private Methods
}
