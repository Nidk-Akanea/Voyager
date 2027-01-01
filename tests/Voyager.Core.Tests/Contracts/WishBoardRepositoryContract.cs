using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Contracts;

/// <summary>
/// What <see cref="IWishBoardRepository"/> promises, run on the fake of the core and on PostgreSQL, like
/// <see cref="WishRepositoryContract"/>.
/// </summary>
[TestClass]
public abstract class WishBoardRepositoryContract
{
    private static readonly Instant _now = Instant.FromUtc(2026, 12, 25, 9, 0);

    private readonly UserId _me = UserId.New();
    private readonly UserId _memberB = UserId.New();

    protected abstract IWishBoardRepository Board { get; }

    protected abstract ITripRepository Trips { get; }

    protected abstract IWishRepository Wishes { get; }

    [TestMethod]
    public async Task NewWish_IsNewWithoutOpinions()
    {
        var kayak = await AddAsync(await NewTripAsync(), "Kayak");

        await ShouldStandAsync(kayak, WishStatus.New);
    }

    [TestMethod]
    [DataRow(WishStatus.ToWorkOn)]
    [DataRow(WishStatus.Selected)]
    [DataRow(WishStatus.Rejected)]
    public async Task ChangeStatus_ThereAndBack_KeepsTheOpinionsAndTheOtherWishes(WishStatus status)
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip, "Kayak");
        var sailing = await AddAsync(trip, "Sailing");
        var opinion = Opinion(_me, WishOpinionLevel.YesBut, "Not in the morning");
        await GiveAsync(kayak, opinion);

        await TakeToAsync(kayak, status);
        await ShouldStandAsync(kayak, status, opinion);
        await ShouldStandAsync(sailing, WishStatus.New);

        (await ChangeStatusAsync(kayak, WishStatus.ToWorkOn)).Should().BeTrue();
        await ShouldStandAsync(kayak, WishStatus.ToWorkOn, opinion);
    }

    [TestMethod]
    [DataRow(WishStatus.New, WishStatus.Selected)]
    [DataRow(WishStatus.New, WishStatus.Rejected)]
    [DataRow(WishStatus.ToWorkOn, WishStatus.New)]
    [DataRow(WishStatus.Selected, WishStatus.Rejected)]
    public async Task ChangeStatus_OffThePath_IsRefusedEvenConfirmed(WishStatus from, WishStatus to)
    {
        var kayak = await AddAsync(await NewTripAsync(), "Kayak");
        await TakeToAsync(kayak, from);

        (await ChangeStatusAsync(kayak, to, confirmed: true)).Should().BeFalse();

        await ShouldStandAsync(kayak, from);
    }

    [TestMethod]
    public async Task ChangeStatus_RejectAMustHave_OnlyOnceConfirmed()
    {
        var kayak = await AddAsync(await NewTripAsync(), "Kayak");
        var must = Opinion(_memberB, WishOpinionLevel.MustHave);
        await GiveAsync(kayak, must);
        await TakeToAsync(kayak, WishStatus.ToWorkOn);

        (await ChangeStatusAsync(kayak, WishStatus.Rejected)).Should().BeFalse();
        await ShouldStandAsync(kayak, WishStatus.ToWorkOn, must);

        (await ChangeStatusAsync(kayak, WishStatus.Rejected, confirmed: true)).Should().BeTrue();
        await ShouldStandAsync(kayak, WishStatus.Rejected, must);
    }

    [TestMethod]
    public async Task ChangeStatus_DecidesOnTheWishAndTheThresholdOfItsTrip()
    {
        var trip = await NewTripAsync();
        await AddAsync(await NewTripAsync(), "Elsewhere");
        var kayak = await AddAsync(trip, "Kayak");
        await GiveAsync(kayak, Opinion(_me, WishOpinionLevel.LoveIt));
        await Trips.ChangeAgreementThresholdAsync(trip, 80, CancellationToken.None);
        (string Text, int Score, int Threshold)? given = null;

        await Board.ChangeStatusAsync(
            kayak,
            (wish, threshold) =>
            {
                given = (wish.Text, wish.Standing.Score, threshold);
                return Result.Success(WishStatus.ToWorkOn);
            },
            CancellationToken.None);

        given.Should().Be(("Kayak", 3, 80));
    }

    [TestMethod]
    public async Task ChangeStatus_Refused_GivesTheRefusalAndWritesNothing()
    {
        var kayak = await AddAsync(await NewTripAsync(), "Kayak");

        var result = await Board.ChangeStatusAsync(
            kayak, (_, _) => Result.Failure<WishStatus>(TripsErrors.SelectionNotConfirmed), CancellationToken.None);

        result.IsFailure.Should().BeTrue();
        result.Error.Should().Be(TripsErrors.SelectionNotConfirmed);
        await ShouldStandAsync(kayak, WishStatus.New);
    }

    [TestMethod]
    public async Task ChangeStatus_WishThatIsGone_DecidesNothing()
    {
        var result = await Board.ChangeStatusAsync(
            WishId.New(), (_, _) => throw new AssertFailedException("There is nothing to decide on."), CancellationToken.None);

        result.Error.Should().Be(TripsErrors.WishNotFound);
    }

    [TestMethod]
    public async Task ChangeStatus_Destination_LeavesItsWishesAsTheyAre()
    {
        var trip = await NewTripAsync();
        var lisbon = await AddAsync(trip, "Lisbon", WishKind.Place);
        var tram = await AddAsync(trip, "Tram 28");
        await Wishes.AttachAsync(tram, lisbon, CancellationToken.None);

        await TakeToAsync(lisbon, WishStatus.Rejected);

        await ShouldStandAsync(tram, WishStatus.New);
        (await FindAsync(tram)).DestinationId.Should().Be(lisbon);
    }

    [TestMethod]
    public async Task GiveOpinion_SeveralMembers_EachHasTheirOwn()
    {
        var kayak = await AddAsync(await NewTripAsync(), "Kayak");
        var mine = Opinion(_me, WishOpinionLevel.LoveIt, "On the sea");
        var theirs = Opinion(_memberB, WishOpinionLevel.FineByMe);

        (await GiveAsync(kayak, mine)).Should().BeTrue();
        (await GiveAsync(kayak, theirs)).Should().BeTrue();

        await ShouldStandAsync(kayak, WishStatus.New, mine, theirs);
    }

    [TestMethod]
    public async Task GiveOpinion_Again_ReplacesTheLevelAndTheComment()
    {
        var kayak = await AddAsync(await NewTripAsync(), "Kayak");
        var last = Opinion(_me, WishOpinionLevel.NotForMe);
        await GiveAsync(kayak, Opinion(_me, WishOpinionLevel.LoveIt, "On the sea"));

        (await GiveAsync(kayak, last)).Should().BeTrue();

        await ShouldStandAsync(kayak, WishStatus.New, last);
    }

    [TestMethod]
    public async Task GiveOpinion_OneMustHaveTooMany_IsRefusedAndThePreviousOpinionStays()
    {
        var trip = await NewTripAsync();
        await AddMustHavesAsync(trip, WishBoard.MAXIMUM_MUST_HAVES);
        var kayak = await AddAsync(trip, "Kayak");
        var before = Opinion(_me, WishOpinionLevel.LoveIt);
        await GiveAsync(kayak, before);

        (await GiveAsync(kayak, Opinion(_me, WishOpinionLevel.MustHave))).Should().BeFalse();

        await ShouldStandAsync(kayak, WishStatus.New, before);
    }

    [TestMethod]
    [DataRow(WishStatus.ToWorkOn)]
    [DataRow(WishStatus.Selected)]
    [DataRow(WishStatus.Rejected)]
    public async Task Opinion_GivenChangedAndWithdrawn_NeverChangesTheStatus(WishStatus status)
    {
        var kayak = await AddAsync(await NewTripAsync(), "Kayak");
        var first = Opinion(_me, WishOpinionLevel.LoveIt);
        var second = Opinion(_me, WishOpinionLevel.NotForMe);
        await TakeToAsync(kayak, status);

        await GiveAsync(kayak, first);
        await ShouldStandAsync(kayak, status, first);

        await GiveAsync(kayak, second);
        await ShouldStandAsync(kayak, status, second);

        await WithdrawAsync(kayak);
        await ShouldStandAsync(kayak, status);
    }

    [TestMethod]
    public async Task GiveOpinion_MustHaveThatAlreadyIsOneAtTheLimit_ChangesItsComment()
    {
        var musts = await AddMustHavesAsync(await NewTripAsync(), WishBoard.MAXIMUM_MUST_HAVES);
        var corrected = Opinion(_me, WishOpinionLevel.MustHave, "Since childhood");

        (await GiveAsync(musts[0], corrected)).Should().BeTrue();

        await ShouldStandAsync(musts[0], WishStatus.New, corrected);
    }

    [TestMethod]
    public async Task GiveOpinion_RejectedMustHave_DoesNotCount()
    {
        var trip = await NewTripAsync();
        var musts = await AddMustHavesAsync(trip, WishBoard.MAXIMUM_MUST_HAVES);
        var kayak = await AddAsync(trip, "Kayak");
        await TakeToAsync(musts[0], WishStatus.Rejected);

        (await GiveAsync(kayak, Opinion(_me, WishOpinionLevel.MustHave))).Should().BeTrue();
    }

    [TestMethod]
    public async Task GiveOpinion_MustHavesOfAnotherMember_DoNotCount()
    {
        var trip = await NewTripAsync();
        await AddMustHavesAsync(trip, WishBoard.MAXIMUM_MUST_HAVES);
        var kayak = await AddAsync(trip, "Kayak");

        (await GiveAsync(kayak, Opinion(_memberB, WishOpinionLevel.MustHave))).Should().BeTrue();
    }

    [TestMethod]
    public async Task GiveOpinion_MustHavesOfAnotherTrip_DoNotCount()
    {
        await AddMustHavesAsync(await NewTripAsync(), WishBoard.MAXIMUM_MUST_HAVES);
        var kayak = await AddAsync(await NewTripAsync(), "Kayak");

        (await GiveAsync(kayak, Opinion(_me, WishOpinionLevel.MustHave))).Should().BeTrue();
    }

    [TestMethod]
    public async Task CountAwaitingOpinion_CountsTheUndecidedWishesWithoutTheOpinionOfTheMember()
    {
        var trip = await NewTripAsync();
        await AddAsync(trip, "New");
        await GiveAsync(await AddAsync(trip, "Only theirs"), Opinion(_memberB, WishOpinionLevel.LoveIt));
        await GiveAsync(await AddAsync(trip, "Mine"), Opinion(_me, WishOpinionLevel.NotForMe));
        foreach (var status in new[] { WishStatus.ToWorkOn, WishStatus.Selected, WishStatus.Rejected })
        {
            await TakeToAsync(await AddAsync(trip, $"{status}"), status);
        }

        (await CountAwaitingAsync(trip)).Should().Equal(new Dictionary<TripId, int> { [trip] = 3 });
    }

    [TestMethod]
    public async Task CountAwaitingOpinion_CountsEachTripApartAndOnlyThoseAsked()
    {
        var trip = await NewTripAsync();
        var other = await NewTripAsync();
        var notAsked = await NewTripAsync();
        await AddAsync(trip, "Kayak");
        await AddAsync(other, "Sailing");
        await AddAsync(other, "Tram 28");
        await AddAsync(notAsked, "Elsewhere");

        (await CountAwaitingAsync(trip, other)).Should().BeEquivalentTo(
            new Dictionary<TripId, int> { [trip] = 1, [other] = 2 });
    }

    [TestMethod]
    public async Task CountAwaitingOpinion_NothingAwaited_IsEmpty()
    {
        var trip = await NewTripAsync();
        await GiveAsync(await AddAsync(trip, "Kayak"), Opinion(_me, WishOpinionLevel.LoveIt));

        (await CountAwaitingAsync(trip)).Should().BeEmpty();
        (await CountAwaitingAsync()).Should().BeEmpty();
    }

    [TestMethod]
    public async Task WithdrawOpinion_RemovesOnlyTheOneOfTheMember()
    {
        var kayak = await AddAsync(await NewTripAsync(), "Kayak");
        var theirs = Opinion(_memberB, WishOpinionLevel.FineByMe);
        await GiveAsync(kayak, Opinion(_me, WishOpinionLevel.LoveIt, "On the sea"));
        await GiveAsync(kayak, theirs);

        (await WithdrawAsync(kayak)).Should().BeTrue();
        (await WithdrawAsync(kayak)).Should().BeTrue("withdrawing none is not an error");

        await ShouldStandAsync(kayak, WishStatus.New, theirs);
    }

    [TestMethod]
    public async Task OtherChangesOfTheWish_KeepItsStanding()
    {
        var trip = await NewTripAsync();
        var lisbon = await AddAsync(trip, "Lisbon", WishKind.Place);
        var tram = await AddAsync(trip, "Tram 28");
        var opinion = Opinion(_me, WishOpinionLevel.YesBut, "Not in the morning");
        await GiveAsync(tram, opinion);
        await TakeToAsync(tram, WishStatus.Selected);

        await Wishes.AttachAsync(tram, lisbon, CancellationToken.None);
        await Wishes.UpdateAsync(tram, new WishDetails("Trams", WishKind.Theme), CancellationToken.None);
        await Wishes.DeleteAsync(lisbon, CancellationToken.None);

        await ShouldStandAsync(tram, WishStatus.Selected, opinion);
    }

    [TestMethod]
    public async Task ListByTrip_GivesTheWishesWithTheirStanding()
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip, "Kayak");
        await AddAsync(trip, "Sailing");
        await GiveAsync(kayak, Opinion(_me, WishOpinionLevel.LoveIt));
        await GiveAsync(kayak, Opinion(_memberB, WishOpinionLevel.FineByMe));

        var wishes = await Wishes.ListByTripAsync(trip, CancellationToken.None);

        wishes.Select(wish => (wish.Text, wish.Standing.Score)).Should().BeEquivalentTo([("Kayak", 5), ("Sailing", 0)]);
    }

    [TestMethod]
    public async Task Delete_WishWithOpinions_FreesTheMustHavesOfTheMember()
    {
        var trip = await NewTripAsync();
        var musts = await AddMustHavesAsync(trip, WishBoard.MAXIMUM_MUST_HAVES);
        var kayak = await AddAsync(trip, "Kayak");

        await Wishes.DeleteAsync(musts[0], CancellationToken.None);

        (await GiveAsync(kayak, Opinion(_me, WishOpinionLevel.MustHave))).Should().BeTrue();
    }

    [TestMethod]
    public async Task Delete_ThenAddWithTheSameIdentifier_HasNoOpinion()
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip, "Kayak");
        await GiveAsync(kayak, Opinion(_me, WishOpinionLevel.LoveIt));

        await Wishes.DeleteAsync(kayak, CancellationToken.None);
        await AddAsync(trip, "Kayak", id: kayak);

        await ShouldStandAsync(kayak, WishStatus.New);
    }

    [TestMethod]
    public async Task Changes_WishThatIsGone_AreRefused()
    {
        var gone = WishId.New();

        (await ChangeStatusAsync(gone, WishStatus.Selected)).Should().BeFalse();
        (await GiveAsync(gone, Opinion(_me, WishOpinionLevel.LoveIt))).Should().BeFalse();
        (await WithdrawAsync(gone)).Should().BeFalse();
    }

    protected abstract Task<TripId> NewTripAsync();

    private static WishOpinion Opinion(UserId member, WishOpinionLevel level, string? comment = null) =>
        WishOpinion.Restore(member, level, comment);

    private async Task<WishId> AddAsync(TripId trip, string text, WishKind kind = WishKind.Activity, WishId? id = null)
    {
        var wish = Wish.Create(id ?? WishId.New(), trip, _me, _now, new WishDetails(text, kind)).Value;
        (await Wishes.TryAddAsync(wish, CancellationToken.None)).Should().BeTrue("the wish is made to be kept");
        return wish.Id;
    }

    private async Task<IReadOnlyList<WishId>> AddMustHavesAsync(TripId trip, int count)
    {
        var musts = new List<WishId>();
        for (var number = 1; number <= count; number++)
        {
            var wish = await AddAsync(trip, $"Must {number}");
            (await GiveAsync(wish, Opinion(_me, WishOpinionLevel.MustHave))).Should().BeTrue("the limit is not reached yet");
            musts.Add(wish);
        }

        return musts;
    }

    private Task<bool> ChangeStatusAsync(WishId wish, WishStatus status, bool confirmed = false) =>
        Board.ChangeStatusAsync(wish, status, confirmed, CancellationToken.None);

    private Task<IReadOnlyDictionary<TripId, int>> CountAwaitingAsync(params TripId[] trips) =>
        Board.CountAwaitingOpinionAsync(trips, _me, CancellationToken.None);

    // Along the path a wish follows from new; the last step is confirmed.
    private async Task TakeToAsync(WishId wish, WishStatus status)
    {
        if (status is WishStatus.Selected or WishStatus.Rejected)
        {
            (await ChangeStatusAsync(wish, WishStatus.ToWorkOn)).Should().BeTrue();
        }

        (await ChangeStatusAsync(wish, status, confirmed: true)).Should().BeTrue();
    }

    private async Task<Wish> FindAsync(WishId id) =>
        await Wishes.FindAsync(id, CancellationToken.None) ?? throw new AssertFailedException("The wish is expected to exist.");

    private Task<bool> GiveAsync(WishId wish, WishOpinion opinion) => Board.GiveOpinionAsync(wish, opinion, CancellationToken.None);

    private async Task ShouldStandAsync(WishId id, WishStatus status, params WishOpinion[] opinions)
    {
        var standing = (await FindAsync(id)).Standing;
        standing.Status.Should().Be(status);
        standing.Opinions.Should().BeEquivalentTo(opinions);
    }

    private Task<bool> WithdrawAsync(WishId wish) => Board.WithdrawOpinionAsync(wish, _me, CancellationToken.None);
}
