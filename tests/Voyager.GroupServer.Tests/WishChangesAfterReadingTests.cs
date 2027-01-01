using AwesomeAssertions;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Tests.Support;

using static Voyager.GroupServer.Tests.TripsServer;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The changes that say what the caller read (proto/voyager/trips/v1/wishes.proto and those of the links, the images and
/// the attached files): what they read reaches the core, and its refusal says what changed. The rules themselves are
/// tested in Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class WishChangesAfterReadingTests
{
    #region Public Methods

    [TestMethod]
    public async Task UpdateWish_OnlyWhatTheCallerChanged_IsWrittenOrRefused()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var wish = await WishAsync(server, tripId);
        var read = new WishDetails { Text = wish.Text, Kind = wish.Kind };
        await UpdateAsync(new() { Text = wish.Text, Kind = WishKind.Theme });

        await UpdateAsync(new() { Text = "Sea kayak", Kind = wish.Kind });

        wish = await WishAsync(server, tripId);
        (wish.Text, wish.Kind).Should().Be(("Sea kayak", WishKind.Theme));
        await ShouldBeRefusedAsync(
            () => UpdateAsync(new() { Text = "Canoe", Kind = read.Kind }), StatusCode.Aborted, "TEXT_CHANGED");
        await ShouldBeRefusedAsync(
            () => UpdateAsync(new() { Text = read.Text, Kind = WishKind.Lodging }), StatusCode.Aborted, "KIND_CHANGED");

        async Task UpdateAsync(WishDetails details) =>
            await server.Wishes.UpdateWishAsync(new() { WishId = wishId, Details = details, ReadDetails = read });
    }

    [TestMethod]
    public async Task Position_ChangedSinceItWasRead_IsRefused()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        await ClassAsync(server, wishId, WishKind.Activity);

        await GiveAsync("47.5622, -2.8371", read: "");
        await ShouldBeRefusedAsync(() => GiveAsync("47.6, -2.9", read: ""), StatusCode.Aborted, "POSITION_CHANGED");
        await ShouldBeRefusedAsync(() => GiveAsync("47.6, -2.9", read: "here"), StatusCode.InvalidArgument, "COORDINATES_MALFORMED");
        await ShouldBeRefusedAsync(() => RemoveAsync(read: "47.6, -2.9"), StatusCode.Aborted, "POSITION_CHANGED");
        await GiveAsync("47.6, -2.9", read: "47.5622, -2.8371");
        await RemoveAsync(read: "47.6, -2.9");

        (await WishAsync(server, tripId)).Position.Should().BeNull();

        async Task GiveAsync(string coordinates, string read) => await server.Wishes.GiveWishPositionAsync(
            new() { WishId = wishId, Coordinates = coordinates, ReadCoordinates = read });

        async Task RemoveAsync(string read) =>
            await server.Wishes.RemoveWishPositionAsync(new() { WishId = wishId, ReadCoordinates = read });
    }

    [TestMethod]
    public async Task ChangeWishTiming_ChangedSinceItWasRead_KeepsTheOtherPartOrIsRefused()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        await ClassAsync(server, wishId, WishKind.Time);
        var july = new WishPeriod { Month = 7 };
        var week = new WishDuration { Kind = WishDurationKind.Week };

        await ChangeAsync(july, null);
        await ChangeAsync(null, week);

        var wish = await WishAsync(server, tripId);
        (wish.Period, wish.Duration).Should().Be((july, week));
        await ShouldBeRefusedAsync(
            () => ChangeAsync(new WishPeriod { Month = 8 }, null), StatusCode.Aborted, "PERIOD_CHANGED");
        await ShouldBeRefusedAsync(
            () => ChangeAsync(null, new WishDuration { Kind = WishDurationKind.Weekend }), StatusCode.Aborted, "DURATION_CHANGED");

        async Task ChangeAsync(WishPeriod? period, WishDuration? duration) => await server.Wishes.ChangeWishTimingAsync(
            new() { WishId = wishId, Period = period, Duration = duration, Read = new WishTiming() });
    }

    [TestMethod]
    public async Task CorrectAndRemoveWishLink_ChangedSinceItWasRead_AreRefused()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var linkId = NewId();
        await server.WishLinks.AddWishLinkAsync(new() { WishId = wishId, LinkId = linkId, Address = "https://example.org" });

        await CorrectAsync("Prices");
        await ShouldBeRefusedAsync(() => CorrectAsync("Hours"), StatusCode.Aborted, "LINK_CHANGED");
        await ShouldBeRefusedAsync(() => RemoveAsync(readName: ""), StatusCode.Aborted, "LINK_CHANGED");
        await RemoveAsync(readName: "Prices");

        async Task RemoveAsync(string readName) => await server.WishLinks.RemoveWishLinkAsync(new()
        {
            WishId = wishId,
            LinkId = linkId,
            Read = new WishLinkText { Address = "https://example.org", Name = readName },
        });

        async Task CorrectAsync(string name) => await server.WishLinks.CorrectWishLinkAsync(new()
        {
            WishId = wishId,
            LinkId = linkId,
            Address = "https://example.org",
            Name = name,
            Read = new WishLinkText { Address = "https://example.org" },
        });
    }

    [TestMethod]
    public async Task ImageAndAttachment_ChangedSinceTheyWereRead_AreRefused()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);
        var (imageId, attachmentId) = (NewId(), NewId());
        await server.WishImages.AddWishImageAsync(new()
        {
            WishId = wishId,
            ImageId = imageId,
            Image = Google.Protobuf.ByteString.CopyFrom(WebPBuilder.Image()),
            Thumbnail = Google.Protobuf.ByteString.CopyFrom(WebPBuilder.Image(32, 24)),
        });
        await server.WishAttachments.AddWishAttachmentAsync(new()
        {
            WishId = wishId,
            AttachmentId = attachmentId,
            FileName = "Programme",
            Attachment = Google.Protobuf.ByteString.CopyFrom(PdfBuilder.Bytes()),
        });

        await CaptionAsync("The beach");
        await ShouldBeRefusedAsync(() => CaptionAsync("The bay"), StatusCode.Aborted, "CAPTION_CHANGED");
        await RenameAsync("Prices");
        await ShouldBeRefusedAsync(() => RenameAsync("Hours"), StatusCode.Aborted, "ATTACHMENT_NAME_CHANGED");
        await ShouldBeRefusedAsync(() => RemoveImageAsync(readCaption: ""), StatusCode.Aborted, "CAPTION_CHANGED");
        await ShouldBeRefusedAsync(
            () => RemoveAttachmentAsync(readName: "Programme"), StatusCode.Aborted, "ATTACHMENT_NAME_CHANGED");
        await RemoveImageAsync(readCaption: "The beach");
        await RemoveAttachmentAsync(readName: "Prices");

        async Task RemoveImageAsync(string readCaption) => await server.WishImages.RemoveWishImageAsync(
            new() { WishId = wishId, ImageId = imageId, ReadCaption = readCaption });

        async Task RemoveAttachmentAsync(string readName) => await server.WishAttachments.RemoveWishAttachmentAsync(
            new() { WishId = wishId, AttachmentId = attachmentId, ReadName = readName });

        async Task CaptionAsync(string caption) => await server.WishImages.CaptionWishImageAsync(
            new() { WishId = wishId, ImageId = imageId, Caption = caption, ReadCaption = "" });

        async Task RenameAsync(string name) => await server.WishAttachments.RenameWishAttachmentAsync(
            new() { WishId = wishId, AttachmentId = attachmentId, Name = name, ReadName = "Programme" });
    }

    #endregion Public Methods

    #region Private Methods

    private static async Task ClassAsync(TripsServer server, string wishId, WishKind kind) =>
        await server.Wishes.UpdateWishAsync(
            new() { WishId = wishId, Details = new WishDetails { Text = "Gulf", Kind = kind } });

    private static async Task<Wish> WishAsync(TripsServer server, string tripId) =>
        (await server.WishBoard.GetWishBoardAsync(new GetWishBoardRequest { TripId = tripId }))
        .Columns.SelectMany(column => column.Wishes).Should().ContainSingle().Subject;

    #endregion Private Methods
}
