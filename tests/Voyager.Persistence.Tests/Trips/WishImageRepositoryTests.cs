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
public sealed class WishImageRepositoryTests : WishImageRepositoryContract
{
    private const int ATTEMPTS = 20;

    private static readonly WishImageFiles _files = WebPBuilder.Files();

    private static TestDatabase _database = null!;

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
    public async Task Add_ByTwoMembersAtTheSameTimeWithOnePlaceLeft_KeepsTenImages()
    {
        var trip = await NewTripAsync();
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var wish = await NewWishAsync(trip);
            for (var count = 0; count < WishImages.MAXIMUM_COUNT - 1; count++)
            {
                (await AddAsync(wish)).IsSuccess.Should().BeTrue();
            }

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                async () => (await AddAsync(wish)).IsSuccess,
                async () => (await AddAsync(wish)).IsSuccess);

            results.Should().ContainSingle(done => done, $"attempt {attempt}: the second one finds no place");
            (await Wishes.FindAsync(wish, CancellationToken.None))!.Images.All.Should().HaveCount(WishImages.MAXIMUM_COUNT);
        }
    }

    [TestMethod]
    public async Task Add_OnTwoWishesAtTheSameTimeWithRoomForOneInTheTrip_KeepsOne()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var trip = await NewTripAsync();
            var (kayak, sailing) = (await NewWishAsync(trip), await NewWishAsync(trip));
            await FillAsync(await NewWishAsync(trip), TripFileVolume.MAXIMUM_BYTES - _files.ByteCount);

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                async () => (await AddAsync(kayak)).IsSuccess,
                async () => (await AddAsync(sailing)).IsSuccess);

            results.Should().ContainSingle(done => done, $"attempt {attempt}: the second one finds no room");
            (await AddAsync(kayak)).ShouldFailWith(TripsErrors.NoRoomLeft);
        }
    }

    [TestMethod]
    public async Task Add_AnotherTripIsFull_HasRoom()
    {
        await FillAsync(await NewWishAsync(await NewTripAsync()), TripFileVolume.MAXIMUM_BYTES);

        (await AddAsync(await NewWishAsync(await NewTripAsync()))).IsSuccess.Should().BeTrue();
    }

    [TestMethod]
    public async Task DeleteTrip_LeavesNoFile()
    {
        var trip = await NewTripAsync();
        var image = NewImage();
        await Images.AddAsync(await NewWishAsync(trip), image, _files, CancellationToken.None);
        (await CountFilesAsync(image.Id)).Should().Be(2);

        await _database.Trips.DeleteAsync(trip, CancellationToken.None);

        (await CountFilesAsync(image.Id)).Should().Be(0);
    }

    protected override async Task<TripId> NewTripAsync() => (await _database.SeedAsync(new TripBuilder().Build())).Id;

    private static WishImage NewImage() =>
        WishImage.Create(WishImageId.New(), UserId.New(), SystemClock.Instance.GetCurrentInstant(), _files).Value;

    private Task<Result<Unit>> AddAsync(WishId wish) =>
        Images.AddAsync(wish, NewImage(), _files, CancellationToken.None);

    private static async Task<int> CountFilesAsync(WishImageId image)
    {
        await using var context = _database.CreateContext();
        return await context.Database
            .SqlQuery<int>($"SELECT count(*)::int AS \"Value\" FROM wish_image_files WHERE image_id = {image.Value}")
            .SingleAsync();
    }

    // An image that says it weighs this much, without the files that do.
    private static async Task FillAsync(WishId wish, long bytes)
    {
        await using var context = _database.CreateContext();
        await context.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO wish_images (id, wish_id, author_id, created_at, width, height, byte_count, fingerprint)
            VALUES ({Guid.CreateVersion7()}, {wish.Value}, {Guid.CreateVersion7()}, now(), 1, 1, {(int)bytes}, 'full')
            """);
    }

    private async Task<WishId> NewWishAsync(TripId trip)
    {
        var details = new WishDetails("Kayak", WishKind.Activity);
        var wish = Wish.Create(WishId.New(), trip, UserId.New(), SystemClock.Instance.GetCurrentInstant(), details).Value;
        await Wishes.TryAddAsync(wish, CancellationToken.None);
        return wish.Id;
    }
}
