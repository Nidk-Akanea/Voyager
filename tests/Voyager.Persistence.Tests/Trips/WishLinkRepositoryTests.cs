using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Contracts;
using Voyager.Core.Trips;
using Voyager.Persistence.Tests.Support;

namespace Voyager.Persistence.Tests.Trips;

/// <summary>
/// PostgreSQL keeps the promises of the port: the tests are those of the contract, and a real race the fake of the core
/// cannot show.
/// </summary>
[TestClass]
public sealed class WishLinkRepositoryTests : WishLinkRepositoryContract
{
    private const int ATTEMPTS = 20;

    private static TestDatabase _database = null!;

    protected override IWishBoardRepository Board => _database.WishBoard;

    protected override IWishLinkRepository Links => _database.WishLinks;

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
    public async Task Add_ByTwoMembersAtTheSameTimeWithRoomForOne_KeepsTenLinks()
    {
        var trip = await NewTripAsync();
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var wish = Wish.Create(
                WishId.New(),
                trip,
                UserId.New(),
                SystemClock.Instance.GetCurrentInstant(),
                new WishDetails("Kayak", null, WishKind.Activity)).Value;
            await Wishes.TryAddAsync(wish, CancellationToken.None);
            await Links.ChangeAsync(
                wish.Id,
                _ => Result.Success(new WishLinks(Enumerable.Range(0, WishLinks.MAXIMUM_COUNT - 1).Select(_ => NewLink()))),
                CancellationToken.None);

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                async () => (await Links.ChangeAsync(wish.Id, links => links.Add(NewLink()), CancellationToken.None)).IsSuccess,
                async () => (await Links.ChangeAsync(wish.Id, links => links.Add(NewLink()), CancellationToken.None)).IsSuccess);

            results.Should().ContainSingle(done => done, $"attempt {attempt}: the second one finds no room");
            (await Wishes.FindAsync(wish.Id, CancellationToken.None))!.Links.All.Should().HaveCount(WishLinks.MAXIMUM_COUNT);
        }
    }

    protected override async Task<TripId> NewTripAsync() => (await _database.SeedAsync(new TripBuilder().Build())).Id;

    private static WishLink NewLink() =>
        WishLink.Create(
            WishLinkId.New(), UserId.New(), SystemClock.Instance.GetCurrentInstant(), "https://example.org", name: null).Value;
}
