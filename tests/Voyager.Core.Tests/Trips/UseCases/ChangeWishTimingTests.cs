using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

/// <summary>
/// The use case of the period and the duration of a wish: who may change them and on which wish. What they may be is tested
/// on <see cref="WishTiming"/>.
/// </summary>
[TestClass]
public sealed class ChangeWishTimingTests
{
    #region Fields

    private static readonly WishTiming _july = new(new WishPeriod(null, null, 7), null);

    private static readonly WishTiming _summer =
        new(new WishPeriod(2027, WishSeason.Summer, null), new WishDuration(WishDurationKind.Days, 10));

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ExecuteAsync_TwoMembers_ReplaceBothAndRemoveThemWithoutChangingTheText()
    {
        var wish = AddWish(WishKind.Time);

        (await ChangeAsync(_world.Me, wish, _summer)).ShouldSucceed();
        TimingOf(wish).Should().Be(_summer);

        (await ChangeAsync(_world.MemberB, wish, _july)).ShouldSucceed();
        TimingOf(wish).Should().Be(_july);

        (await ChangeAsync(_world.Me, wish, WishTiming.None)).ShouldSucceed();
        TimingOf(wish).Should().Be(WishTiming.None);
        (await ChangeAsync(_world.Me, wish, WishTiming.None)).ShouldSucceed();
        _world.Wishes.Find(wish.Id)!.Text.Should().Be("This summer");
    }

    [TestMethod]
    public async Task ExecuteAsync_ByType_OnlyATimeHasOne()
    {
        foreach (var kind in Enum.GetValues<WishKind>())
        {
            var wish = AddWish(kind);

            var result = await ChangeAsync(_world.Me, wish, _summer);

            if (kind == WishKind.Time)
            {
                result.ShouldSucceed();
            }
            else
            {
                result.ShouldFailWith(TripsErrors.CannotHaveTiming);
                TimingOf(wish).Should().Be(WishTiming.None);
            }
        }
    }

    [TestMethod]
    [DataRow(WishStatus.New)]
    [DataRow(WishStatus.ToWorkOn)]
    [DataRow(WishStatus.Selected)]
    [DataRow(WishStatus.Rejected)]
    public async Task ExecuteAsync_WhateverTheStatus_IsAccepted(WishStatus status)
    {
        var wish = _world.AddWish(_world.AddTripOfMyGroup(), "This summer", WishKind.Time, status: status);

        (await ChangeAsync(_world.Me, wish, _summer)).ShouldSucceed();
    }

    [TestMethod]
    public async Task ExecuteAsync_TypeChangedByAnotherMemberMeanwhile_IsRefused()
    {
        var wish = AddWish(WishKind.Time);
        _world.Wishes.BeforeNextChange = () => UpdateAsync(wish, WishKind.Theme);

        (await ChangeAsync(_world.Me, wish, _summer)).ShouldFailWith(TripsErrors.CannotHaveTiming);

        TimingOf(wish).Should().Be(WishTiming.None);
    }

    [TestMethod]
    public async Task ExecuteAsync_Refused_KeepsTheFormerOnes()
    {
        var wish = AddWish(WishKind.Time);
        await ChangeAsync(_world.Me, wish, _summer);

        (await ChangeAsync(_world.Me, wish, _july with { Duration = new WishDuration(WishDurationKind.Days, 400) }))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.DAYS_FIELD, TripsErrors.OUT_OF_RANGE));

        TimingOf(wish).Should().Be(_summer);
    }

    [TestMethod]
    [DataRow(WishKind.Time, true)]
    [DataRow(WishKind.Place, false)]
    [DataRow(WishKind.Unclassified, false)]
    public async Task UpdateAsync_AnotherType_KeepsThemOnlyWhenItStaysATime(WishKind kind, bool isKept)
    {
        var wish = AddWish(WishKind.Time);
        await ChangeAsync(_world.Me, wish, _summer);

        await UpdateAsync(wish, kind);

        TimingOf(wish).Should().Be(isKept ? _summer : WishTiming.None);
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesWishNotFoundWhateverTheRequest()
    {
        var wish = AddWish(WishKind.Time);
        await ChangeAsync(_world.Me, wish, _summer);

        (await ChangeAsync(_world.MemberC, wish, _july)).ShouldFailWith(TripsErrors.WishNotFound);
        (await ChangeAsync(_world.MemberC, wish, WishTiming.None)).ShouldFailWith(TripsErrors.WishNotFound);
        (await ChangeAsync(_world.MemberC, wish, new WishTiming(new WishPeriod(1, null, null), null)))
            .ShouldFailWith(TripsErrors.WishNotFound);

        TimingOf(wish).Should().Be(_summer);
    }

    #endregion Public Methods

    #region Private Methods

    private Wish AddWish(WishKind kind) => _world.AddWish(_world.AddTripOfMyGroup(), "This summer", kind);

    private Task<Result<Unit>> ChangeAsync(UserId caller, Wish wish, WishTiming timing) =>
        new ChangeWishTiming(_world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish.Id, timing), CancellationToken.None);

    private WishTiming TimingOf(Wish wish) => _world.Wishes.Find(wish.Id)!.Timing;

    private Task<Result<Unit>> UpdateAsync(Wish wish, WishKind kind) =>
        _world.Wishes.UpdateAsync(wish.Id, new WishDetails("Summer", kind), CancellationToken.None);

    #endregion Private Methods
}
