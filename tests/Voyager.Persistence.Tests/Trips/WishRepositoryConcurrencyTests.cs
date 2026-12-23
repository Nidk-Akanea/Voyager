using System.Diagnostics;

using AwesomeAssertions;

using Microsoft.EntityFrameworkCore;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Trips;
using Voyager.Persistence.Tests.Support;

namespace Voyager.Persistence.Tests.Trips;

/// <summary>
/// Two members at the same time: what the lock of the trip is for, and what the fake of the core cannot show. After each
/// race, the lists must be whole (<see cref="ShouldBeWholeAsync"/>).
/// </summary>
[TestClass]
public sealed class WishRepositoryConcurrencyTests
{
    // The same race is run several times: a single run could win by luck.
    private const int ATTEMPTS = 15;

    private static TestDatabase _database = null!;

    private static IWishRepository Wishes => _database.Wishes;

    [ClassCleanup]
    public static async Task CleanupAsync() => await _database.DisposeAsync();

    [ClassInitialize]
    public static async Task InitializeAsync(TestContext context)
    {
        ArgumentNullException.ThrowIfNull(context);

        _database = await TestDatabase.CreateAsync();
    }

    [TestMethod]
    public async Task TryAdd_SeveralWishesAtTheSameTime_KeepsThemAllAtDifferentPlaces()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var trip = await NewTripAsync();
            var wishes = Enumerable.Range(0, 5).Select(index => NewWish(trip, $"Wish {index}", WishKind.Activity)).ToArray();

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                [.. wishes.Select(wish => (Func<Task<bool>>)(() => Wishes.TryAddAsync(wish, CancellationToken.None)))]);

            results.Should().OnlyContain(added => added);
            await ShouldBeWholeAsync(trip, wishes.Length);
        }
    }

    [TestMethod]
    public async Task TryAdd_SameIdentifierInTwoTripsAtTheSameTime_ExactlyOneSucceedsAndNoneThrows()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var wish = NewWish(await NewTripAsync(), "Kayak", WishKind.Activity);
            var same = NewWish(await NewTripAsync(), "Surf", WishKind.Activity, wish.Id);

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                () => Wishes.TryAddAsync(wish, CancellationToken.None),
                () => Wishes.TryAddAsync(same, CancellationToken.None));

            results.Count(added => added).Should().Be(1, $"attempt {attempt}: exactly one creation wins");
        }
    }

    [TestMethod]
    public async Task TryAdd_SameWishTwiceAtTheSameTime_KeepsItOnceAndNoneThrows()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var trip = await NewTripAsync();
            var wish = NewWish(trip, "Kayak", WishKind.Activity);

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                () => Wishes.TryAddAsync(wish, CancellationToken.None),
                () => Wishes.TryAddAsync(wish, CancellationToken.None));

            results.Count(added => added).Should().Be(1, $"attempt {attempt}: exactly one creation wins");
            await ShouldBeWholeAsync(trip, 1);
        }
    }

    [TestMethod]
    public async Task Changes_WhileTheTripIsDeleted_NeverThrowAndLeaveNoWish()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var trip = await NewTripAsync();
            var lisbon = await AddAsync(trip, "Lisbon", WishKind.Destination);
            var tram = await AddAsync(trip, "Tram 28", WishKind.Activity);
            var fado = await AddAsync(trip, "Fado", WishKind.Activity);
            await Wishes.AttachAsync(fado, lisbon, CancellationToken.None);

            await TestDatabaseSeeding.RunTogetherAsync(
                () => Wishes.AttachAsync(tram, lisbon, CancellationToken.None),
                () => Wishes.MoveAsync(tram, 0, CancellationToken.None),
                () => Wishes.UpdateAsync(lisbon, new WishDetails("Lisbon", null, WishKind.Theme), CancellationToken.None),
                () => Wishes.DeleteAsync(fado, CancellationToken.None),
                () => _database.Trips.DeleteAsync(trip, CancellationToken.None));

            await ShouldBeWholeAsync(trip, 0);
        }
    }

    [TestMethod]
    public async Task Move_IdentifierNowInAnotherTrip_IsRefusedAndThatTripDoesNotChange()
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip, "Kayak", WishKind.Activity);
        var other = await NewTripAsync();
        await AddAsync(other, "Surf", WishKind.Activity);
        await using var context = _database.CreateContext();
        await using var transaction = await context.Database.BeginTransactionAsync();
        await LockTripAsync(context, trip);

        // The move has read the first trip and waits for it; meanwhile, the wish is gone and its identifier used again.
        var waiting = Wishes.MoveAsync(kayak, 0, CancellationToken.None);
        await ShouldStillWaitAsync(waiting);
        await context.Database.ExecuteSqlAsync($"UPDATE wishes SET trip_id = {other.Value}, position = 1 WHERE id = {kayak.Value}");
        await transaction.CommitAsync();

        (await waiting).Should().BeFalse();
        (await Wishes.ListByTripAsync(other, CancellationToken.None)).Select(wish => wish.Text).Should().Equal("Surf", "Kayak");
    }

    [TestMethod]
    public async Task TryAdd_WhileTheTripIsDeleted_NeverThrowsAndLeavesNoWish()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var trip = await NewTripAsync();
            var wish = NewWish(trip, "Kayak", WishKind.Activity);

            await TestDatabaseSeeding.RunTogetherAsync(
                () => Wishes.TryAddAsync(wish, CancellationToken.None),
                () => _database.Trips.DeleteAsync(trip, CancellationToken.None));

            (await Wishes.FindAsync(wish.Id, CancellationToken.None)).Should().BeNull($"attempt {attempt}: the trip took it or refused it");
        }
    }

    [TestMethod]
    [DataRow(true)]
    [DataRow(false)]
    public async Task Attach_WhileTheDestinationGoesOrChangesType_NeverLeavesAWishAttachedToIt(bool deleted)
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var trip = await NewTripAsync();
            var lisbon = await AddAsync(trip, "Lisbon", WishKind.Destination);
            var tram = await AddAsync(trip, "Tram 28", WishKind.Activity);
            var fado = await AddAsync(trip, "Fado", WishKind.Activity);

            await TestDatabaseSeeding.RunTogetherAsync(
                () => Wishes.AttachAsync(tram, lisbon, CancellationToken.None),
                () => Wishes.AttachAsync(fado, lisbon, CancellationToken.None),
                () => deleted
                    ? Wishes.DeleteAsync(lisbon, CancellationToken.None)
                    : Wishes.UpdateAsync(lisbon, new WishDetails("Lisbon", null, WishKind.Theme), CancellationToken.None));

            var wishes = await ShouldBeWholeAsync(trip, deleted ? 2 : 3);
            wishes.Should().OnlyContain(wish => wish.DestinationId == null, $"attempt {attempt}: there is no destination left");
        }
    }

    [TestMethod]
    public async Task Attach_WhileTheWishBecomesADestination_NeverMakesTwoLevels()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var trip = await NewTripAsync();
            var lisbon = await AddAsync(trip, "Lisbon", WishKind.Destination);
            var sintra = await AddAsync(trip, "Sintra", WishKind.Activity);

            await TestDatabaseSeeding.RunTogetherAsync(
                () => Wishes.AttachAsync(sintra, lisbon, CancellationToken.None),
                () => Wishes.UpdateAsync(sintra, new WishDetails("Sintra", null, WishKind.Destination), CancellationToken.None));

            await ShouldBeWholeAsync(trip, 2);
            (await Wishes.FindAsync(sintra, CancellationToken.None))!.Kind.Should().Be(WishKind.Destination);
        }
    }

    [TestMethod]
    public async Task Move_SeveralWishesAtTheSameTime_LosesAndDuplicatesNone()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var trip = await NewTripAsync();
            var ids = new List<WishId>();
            for (var index = 0; index < 4; index++)
            {
                ids.Add(await AddAsync(trip, $"Wish {index}", WishKind.Activity));
            }

            var late = NewWish(trip, "Late", WishKind.Activity);
            var results = await TestDatabaseSeeding.RunTogetherAsync(
                () => Wishes.MoveAsync(ids[3], 0, CancellationToken.None),
                () => Wishes.MoveAsync(ids[0], 2, CancellationToken.None),
                () => Wishes.MoveAsync(ids[1], 99, CancellationToken.None),
                () => Wishes.TryAddAsync(late, CancellationToken.None));

            results.Should().OnlyContain(done => done);
            await ShouldBeWholeAsync(trip, 5);
        }
    }

    [TestMethod]
    public async Task Changes_WaitForTheChangeOfAnotherMemberOfTheSameTripOnly()
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip, "Kayak", WishKind.Activity);
        var other = await NewTripAsync();
        await using var context = _database.CreateContext();
        await using var transaction = await context.Database.BeginTransactionAsync();
        await LockTripAsync(context, trip);

        var waiting = Wishes.MoveAsync(kayak, 0, CancellationToken.None);
        await AddAsync(other, "Surf", WishKind.Activity);

        await ShouldStillWaitAsync(waiting);
        await transaction.RollbackAsync();
        (await waiting).Should().BeTrue();
    }

    private static async Task<WishId> AddAsync(TripId trip, string text, WishKind kind)
    {
        var wish = NewWish(trip, text, kind);
        (await Wishes.TryAddAsync(wish, CancellationToken.None)).Should().BeTrue("the wish is made to be kept");
        return wish.Id;
    }

    // Another member in the middle of a change: the trip is locked as the repository does, until the transaction ends.
    private static async Task LockTripAsync(VoyagerDbContext context, TripId trip) =>
        await context.Database.ExecuteSqlAsync($"SELECT 1 FROM trips WHERE id = {trip.Value} FOR NO KEY UPDATE");

    private static async Task<TripId> NewTripAsync() => (await _database.SeedAsync(new TripBuilder().Build())).Id;

    private static Wish NewWish(TripId trip, string text, WishKind kind, WishId? id = null) =>
        Wish.Create(id ?? WishId.New(), trip, UserId.New(), Instant.FromUtc(2026, 12, 23, 9, 0), new WishDetails(text, null, kind)).Value;

    // Every wish is there, attached only as the port allows, and no two have the same place in a list.
    private static async Task<IReadOnlyList<Wish>> ShouldBeWholeAsync(TripId trip, int count)
    {
        var wishes = await Wishes.ListByTripAsync(trip, CancellationToken.None);
        wishes.Should().HaveCount(count);
        foreach (var attached in wishes.Where(wish => wish.DestinationId is not null))
        {
            attached.CanBeAttached.Should().BeTrue();
            wishes.Should().Contain(wish => wish.Id == attached.DestinationId && wish.CanHoldWishes);
        }

        var shared = await _database.ColumnAsync(
            $"SELECT position::text FROM wishes WHERE trip_id = '{trip.Value}' GROUP BY destination_id, position HAVING count(*) > 1");
        shared.Should().BeEmpty("two wishes never have the same place in a list");
        return wishes;
    }

    // Until PostgreSQL itself says that a session of this database waits for a lock: a delay alone could end before the
    // change has even started, on a slow machine.
    private static async Task ShouldStillWaitAsync(Task change)
    {
        const string blockedSessions =
            "SELECT pid::text FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'";

        var elapsed = Stopwatch.StartNew();
        while ((await _database.ColumnAsync(blockedSessions)).Count == 0)
        {
            change.IsCompleted.Should().BeFalse("the trip is locked by another change");
            elapsed.Elapsed.Should().BeLessThan(TimeSpan.FromSeconds(30), "the change should reach the lock of the trip");
            await Task.Delay(TimeSpan.FromMilliseconds(20));
        }

        change.IsCompleted.Should().BeFalse("the trip is locked by another change");
    }
}
