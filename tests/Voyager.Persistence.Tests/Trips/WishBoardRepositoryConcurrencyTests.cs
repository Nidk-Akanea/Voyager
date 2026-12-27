using AwesomeAssertions;

using Microsoft.EntityFrameworkCore;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Contracts;
using Voyager.Core.Trips;
using Voyager.Persistence.Tests.Support;

namespace Voyager.Persistence.Tests.Trips;

/// <summary>
/// Several changes of the board at the same time: the rules are checked on what the previous change left, which the fake
/// of the core cannot show.
/// </summary>
[TestClass]
public sealed class WishBoardRepositoryConcurrencyTests
{
    // The same race is run several times: a single run could win by luck.
    private const int ATTEMPTS = 15;

    private static readonly UserId _me = UserId.New();
    private static readonly UserId _memberB = UserId.New();

    private static TestDatabase _database = null!;

    private static IWishBoardRepository Board => _database.WishBoard;

    [ClassCleanup]
    public static async Task CleanupAsync() => await _database.DisposeAsync();

    [ClassInitialize]
    public static async Task InitializeAsync(TestContext context)
    {
        ArgumentNullException.ThrowIfNull(context);

        _database = await TestDatabase.CreateAsync();
    }

    [TestMethod]
    public async Task GiveOpinion_MoreMustHavesThanAllowedAtTheSameTime_KeepsOnlyTheLimit()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var trip = await NewTripAsync();
            var wishes = new List<WishId>();
            for (var number = 0; number < WishBoard.MAXIMUM_MUST_HAVES + 2; number++)
            {
                wishes.Add(await AddAsync(trip));
            }

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                [.. wishes.Select(wish => (Func<Task<bool>>)(() => GiveAsync(wish, _me, WishOpinionLevel.MustHave)))]);

            results.Count(given => given).Should().Be(WishBoard.MAXIMUM_MUST_HAVES, $"attempt {attempt}: the limit holds");
            var kept = await _database.Wishes.ListByTripAsync(trip, CancellationToken.None);
            kept.Count(wish => wish.Standing.IsMustHave).Should().Be(WishBoard.MAXIMUM_MUST_HAVES);
        }
    }

    [TestMethod]
    public async Task GiveOpinion_TwoMembersAndAStatusAtTheSameTime_KeepsEverything()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var wish = await AddAsync(await NewTripAsync());

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                () => GiveAsync(wish, _me, WishOpinionLevel.LoveIt),
                () => GiveAsync(wish, _memberB, WishOpinionLevel.FineByMe),
                () => Board.ChangeStatusAsync(wish, WishStatus.ToWorkOn, confirmed: false, CancellationToken.None));

            results.Should().OnlyContain(done => done);
            var standing = (await _database.Wishes.FindAsync(wish, CancellationToken.None))!.Standing;
            standing.Score.Should().Be(5, $"attempt {attempt}: no opinion undoes another");
            standing.Status.Should().Be(WishStatus.ToWorkOn);
        }
    }

    [TestMethod]
    public async Task GiveOpinion_SameMemberTwiceAtTheSameTime_KeepsOneAndNoneThrows()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var wish = await AddAsync(await NewTripAsync());

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                () => GiveAsync(wish, _me, WishOpinionLevel.LoveIt),
                () => GiveAsync(wish, _me, WishOpinionLevel.NotForMe));

            results.Should().OnlyContain(done => done);
            (await _database.Wishes.FindAsync(wish, CancellationToken.None))!.Standing.Opinions.Should().ContainSingle();
        }
    }

    [TestMethod]
    public async Task ChangeStatus_BecomesAMustHaveWhileItWaits_AsksForAConfirmation()
    {
        var trip = await NewTripAsync();
        var wish = await AddAsync(trip);
        (await Board.ChangeStatusAsync(wish, WishStatus.ToWorkOn, confirmed: false, CancellationToken.None)).Should().BeTrue();
        await using var context = _database.CreateContext();
        await using var transaction = await context.Database.BeginTransactionAsync();
        await context.LockTripAsync(trip);

        // The rejection has read a wish no one needs, and waits for the other member, who cannot do without it.
        var waiting = Board.ChangeStatusAsync(wish, WishStatus.Rejected, confirmed: false, CancellationToken.None);
        await _database.ShouldStillWaitAsync(waiting);
        await context.Database.ExecuteSqlAsync(
            $"INSERT INTO wish_opinions (wish_id, member_id, level) VALUES ({wish.Value}, {_memberB.Value}, {(int)WishOpinionLevel.MustHave})");
        await transaction.CommitAsync();

        (await waiting).Should().BeFalse();
        (await _database.Wishes.FindAsync(wish, CancellationToken.None))!.Standing.Status.Should().Be(WishStatus.ToWorkOn);
    }

    [TestMethod]
    public async Task ChangeStatus_ThresholdRaisedWhileItWaits_AsksForAConfirmation()
    {
        var trip = await NewTripAsync();
        var wish = await AddAsync(trip);
        (await SelectAsync()).IsFailure.Should().BeTrue("the group does not work on it yet");
        await Board.ChangeStatusAsync(wish, WishStatus.ToWorkOn, confirmed: false, CancellationToken.None);
        await using var context = _database.CreateContext();
        await using var transaction = await context.Database.BeginTransactionAsync();
        await context.LockTripAsync(trip);

        // One of the two members agrees: enough for 50 %, no longer for the 80 % another member is asking for.
        await context.Database.ExecuteSqlAsync($"UPDATE trips SET agreement_threshold = 80 WHERE id = {trip.Value}");
        var waiting = SelectAsync();
        await _database.ShouldStillWaitAsync(waiting);
        await transaction.CommitAsync();

        (await waiting).Error.Should().Be(TripsErrors.SelectionNotConfirmed);
        (await _database.Wishes.FindAsync(wish, CancellationToken.None))!.Standing.Status.Should().Be(WishStatus.ToWorkOn);

        await _database.Trips.ChangeAgreementThresholdAsync(trip, 50, CancellationToken.None);
        (await SelectAsync()).IsSuccess.Should().BeTrue();

        Task<Result<Unit>> SelectAsync() => Board.ChangeStatusAsync(
            wish,
            (found, threshold) => found.DecideStatus(WishStatus.Selected, new WishAgreement(1, 2, threshold), confirmed: false),
            CancellationToken.None);
    }

    [TestMethod]
    public async Task ChangeAgreementThreshold_WhileAWishIsDecided_Waits()
    {
        var trip = await NewTripAsync();
        await using var context = _database.CreateContext();
        await using var transaction = await context.Database.BeginTransactionAsync();
        await context.LockTripAsync(trip);

        var waiting = ChangeAsync();
        await _database.ShouldStillWaitAsync(waiting);
        await transaction.CommitAsync();

        await waiting;
        (await _database.Trips.FindAsync(trip, CancellationToken.None))!.AgreementThreshold.Should().Be(80);

        async Task<bool> ChangeAsync()
        {
            await _database.Trips.ChangeAgreementThresholdAsync(trip, 80, CancellationToken.None);
            return true;
        }
    }

    [TestMethod]
    public async Task ChangeStatus_SelectedAndRejectedAtTheSameTime_OnlyOneIsDone()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var wish = await AddAsync(await NewTripAsync());
            await Board.ChangeStatusAsync(wish, WishStatus.ToWorkOn, confirmed: false, CancellationToken.None);

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                () => Board.ChangeStatusAsync(wish, WishStatus.Selected, confirmed: true, CancellationToken.None),
                () => Board.ChangeStatusAsync(wish, WishStatus.Rejected, confirmed: false, CancellationToken.None));

            results.Should().ContainSingle(done => done, $"attempt {attempt}: the second one no longer starts from there");
        }
    }

    [TestMethod]
    [DataRow(true)]
    [DataRow(false)]
    public async Task Changes_WhileTheWishOrItsTripIsDeleted_NeverThrowAndLeaveNoOpinion(bool wholeTrip)
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var trip = await NewTripAsync();
            var wish = await AddAsync(trip);
            await GiveAsync(wish, _memberB, WishOpinionLevel.FineByMe);

            await TestDatabaseSeeding.RunTogetherAsync(
                () => GiveAsync(wish, _me, WishOpinionLevel.LoveIt),
                () => Board.ChangeStatusAsync(wish, WishStatus.ToWorkOn, confirmed: false, CancellationToken.None),
                () => Board.WithdrawOpinionAsync(wish, _memberB, CancellationToken.None),
                () => wholeTrip
                    ? _database.Trips.DeleteAsync(trip, CancellationToken.None)
                    : _database.Wishes.DeleteAsync(wish, CancellationToken.None));

            (await _database.ColumnAsync($"SELECT member_id::text FROM wish_opinions WHERE wish_id = '{wish.Value}'"))
                .Should().BeEmpty($"attempt {attempt}: the opinions go with the wish");
        }
    }

    private static async Task<WishId> AddAsync(TripId trip)
    {
        var details = new WishDetails("Kayak", null, WishKind.Activity);
        var wish = Wish.Create(WishId.New(), trip, _me, Instant.FromUtc(2026, 12, 25, 9, 0), details).Value;
        (await _database.Wishes.TryAddAsync(wish, CancellationToken.None)).Should().BeTrue("the wish is made to be kept");
        return wish.Id;
    }

    private static Task<bool> GiveAsync(WishId wish, UserId member, WishOpinionLevel level) =>
        Board.GiveOpinionAsync(wish, WishOpinion.Restore(member, level, comment: null), CancellationToken.None);

    private static async Task<TripId> NewTripAsync() => (await _database.SeedAsync(new TripBuilder().Build())).Id;
}
