using AwesomeAssertions;

using Microsoft.EntityFrameworkCore;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Contracts;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Persistence.Tests.Support;

namespace Voyager.Persistence.Tests.Trips;

/// <summary>
/// PostgreSQL keeps the promises of the port: the tests are those of the contract, and what the fake of the core cannot
/// show: real races, and what is left in the tables.
/// </summary>
[TestClass]
public sealed class WishAttachmentRepositoryTests : WishAttachmentRepositoryContract
{
    private const int ATTEMPTS = 20;

    private static readonly WishAttachmentFile _file = PdfBuilder.File();
    private static readonly WishImageFiles _images = WebPBuilder.Files();

    private static TestDatabase _database = null!;

    protected override IWishAttachmentRepository Attachments => _database.WishAttachments;

    protected override IWishBoardRepository Board => _database.WishBoard;

    protected override IWishImageRepository Images => _database.WishImages;

    protected override IWishRepository Wishes => _database.Wishes;

    [ClassCleanup]
    public static async Task CleanupAsync() => await _database.DisposeAsync();

    [ClassInitialize]
    public static async Task InitializeAsync(TestContext context)
    {
        ArgumentNullException.ThrowIfNull(context);

        _database = await TestDatabase.CreateAsync();
    }

    [TestMethod]
    public async Task Add_ByTwoMembersAtTheSameTimeWithOnePlaceLeft_KeepsFiveFiles()
    {
        var trip = await NewTripAsync();
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var wish = await NewWishAsync(trip);
            for (var count = 0; count < WishAttachments.MAXIMUM_COUNT - 1; count++)
            {
                (await AddAsync(wish)).IsSuccess.Should().BeTrue();
            }

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                async () => (await AddAsync(wish)).IsSuccess,
                async () => (await AddAsync(wish)).IsSuccess);

            results.Should().ContainSingle(done => done, $"attempt {attempt}: the second one finds no place");
            (await Wishes.FindAsync(wish, CancellationToken.None))!.Attachments.All
                .Should().HaveCount(WishAttachments.MAXIMUM_COUNT);
        }
    }

    [TestMethod]
    public async Task Add_FileAndImageAtTheSameTimeWithRoomForOneInTheTrip_KeepsOne()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var trip = await NewTripAsync();
            var (kayak, sailing) = (await NewWishAsync(trip), await NewWishAsync(trip));
            var room = Math.Max(_file.Content.Length, _images.ByteCount);
            var full = WishAttachment.Restore(
                WishAttachmentId.New(), UserId.New(), Now, "full", (int)TripFileVolume.MAXIMUM_BYTES - room, "full");
            (await Attachments.AddAsync(await NewWishAsync(trip), full, _file, CancellationToken.None))
                .IsSuccess.Should().BeTrue();
            var image = WishImage.Create(WishImageId.New(), UserId.New(), Now, _images).Value;

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                async () => (await AddAsync(kayak)).IsSuccess,
                async () => (await Images.AddAsync(sailing, image, _images, CancellationToken.None)).IsSuccess);

            results.Should().ContainSingle(done => done, $"attempt {attempt}: the second one finds no room");
        }
    }

    [TestMethod]
    public async Task DeleteTrip_LeavesNoContent()
    {
        var trip = await NewTripAsync();
        var attachment = NewAttachment();
        await Attachments.AddAsync(await NewWishAsync(trip), attachment, _file, CancellationToken.None);
        (await CountFilesAsync(attachment.Id)).Should().Be(1);

        await _database.Trips.DeleteAsync(trip, CancellationToken.None);

        (await CountFilesAsync(attachment.Id)).Should().Be(0);
    }

    protected override async Task<TripId> NewTripAsync() => (await _database.SeedAsync(new TripBuilder().Build())).Id;

    private static Instant Now => SystemClock.Instance.GetCurrentInstant();

    private static async Task<int> CountFilesAsync(WishAttachmentId attachment)
    {
        await using var context = _database.CreateContext();
        return await context.Database
            .SqlQuery<int>(
                $"""
                SELECT count(*)::int AS "Value" FROM wish_attachment_files WHERE attachment_id = {attachment.Value}
                """)
            .SingleAsync();
    }

    private static WishAttachment NewAttachment() =>
        WishAttachment.Create(WishAttachmentId.New(), UserId.New(), Now, "programme.pdf", _file).Value;

    private Task<Result<Unit>> AddAsync(WishId wish) =>
        Attachments.AddAsync(wish, NewAttachment(), _file, CancellationToken.None);

    private async Task<WishId> NewWishAsync(TripId trip)
    {
        var details = new WishDetails("Kayak", WishKind.Activity);
        var wish = Wish.Create(WishId.New(), trip, UserId.New(), Now, details).Value;
        await Wishes.TryAddAsync(wish, CancellationToken.None);
        return wish.Id;
    }
}
