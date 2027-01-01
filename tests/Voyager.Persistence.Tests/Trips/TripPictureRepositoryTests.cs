using AwesomeAssertions;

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
public sealed class TripPictureRepositoryTests : TripPictureRepositoryContract
{
    private const int ATTEMPTS = 20;

    private static readonly ImageFiles _files = WebPBuilder.Files();

    private static TestDatabase _database = null!;

    protected override IWishImageRepository Images => _database.WishImages;

    protected override ITripPictureRepository Pictures => _database.TripPictures;

    protected override ITripRepository Trips => _database.Trips;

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
    public async Task Add_ByTwoMembersAtTheSameTimeWithOnePlaceLeft_KeepsFivePictures()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var trip = await NewTripAsync();
            for (var count = 0; count < TripPictures.MAXIMUM_COUNT - 1; count++)
            {
                (await AddAsync(trip)).IsSuccess.Should().BeTrue();
            }

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                async () => (await AddAsync(trip)).IsSuccess,
                async () => (await AddAsync(trip)).IsSuccess);

            results.Should().ContainSingle(done => done, $"attempt {attempt}: the second one finds no place");
            (await Pictures.ListAsync(trip, CancellationToken.None)).All.Should().HaveCount(TripPictures.MAXIMUM_COUNT);
        }
    }

    [TestMethod]
    public async Task ChooseAndRemove_AtTheSameTime_NeverFailNorLeaveAPictureThatIsGone()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var trip = await NewTripAsync();
            var picture = NewPicture();
            await Pictures.AddAsync(trip, picture, _files, CancellationToken.None);
            var chosen = TripAmbience.Create(picture.Id, 60).Value;

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                async () => await Trips.ChangeAmbienceAsync(trip, chosen, CancellationToken.None) is { IsSuccess: true }
                    or { Error.Code: "picture-not-found" },
                async () => (await Pictures.RemoveAsync(trip, picture.Id, CancellationToken.None)).IsSuccess);

            results.Should().AllBeEquivalentTo(true, $"attempt {attempt}");
            (await Trips.FindAsync(trip, CancellationToken.None))!.Ambience.Should().Be(TripAmbience.Default);
        }
    }

    [TestMethod]
    public async Task RemoveOrDeleteTrip_LeavesNoFile()
    {
        var (removed, deleted) = (NewPicture(), NewPicture());
        var trip = await NewTripAsync();
        await Pictures.AddAsync(trip, removed, _files, CancellationToken.None);
        await Pictures.AddAsync(trip, deleted, _files, CancellationToken.None);
        (await CountFilesAsync(removed, deleted)).Should().Be("4");

        await Pictures.RemoveAsync(trip, removed.Id, CancellationToken.None);
        (await CountFilesAsync(removed, deleted)).Should().Be("2");

        await Trips.DeleteAsync(trip, CancellationToken.None);
        (await CountFilesAsync(removed, deleted)).Should().Be("0");
    }

    protected override async Task<TripId> NewTripAsync() => (await _database.SeedAsync(new TripBuilder().Build())).Id;

    private static async Task<string> CountFilesAsync(TripPicture one, TripPicture other) =>
        (await _database.ColumnAsync(
            $"SELECT count(*)::text FROM trip_picture_files WHERE picture_id IN ('{one.Id.Value}', '{other.Id.Value}')"))[0];

    private static TripPicture NewPicture() =>
        TripPicture.Create(TripPictureId.New(), UserId.New(), SystemClock.Instance.GetCurrentInstant(), _files).Value;

    private Task<Result<Unit>> AddAsync(TripId trip) =>
        Pictures.AddAsync(trip, NewPicture(), _files, CancellationToken.None);
}
