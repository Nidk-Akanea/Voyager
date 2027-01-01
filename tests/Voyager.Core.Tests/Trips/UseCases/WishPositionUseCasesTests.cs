using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

/// <summary>
/// The use cases of the position of a wish: who may give it and to which wish. How it is read is tested on
/// <see cref="WishPosition"/>.
/// </summary>
[TestClass]
public sealed class WishPositionUseCasesTests
{
    #region Fields

    private const string COORDINATES = "47.5622, -2.8371";

    private static readonly GeoPoint _point = GeoPoint.TryCreate(47.5622m, -2.8371m)!;

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task Position_GivenReplacedAndRemovedByTwoMembers()
    {
        var gulf = AddWish(WishKind.Place);

        (await GiveAsync(_world.Me, gulf, COORDINATES)).ShouldSucceed();
        PositionOf(gulf).Should().Be(_point);

        (await GiveAsync(_world.MemberB, gulf, "0, 0")).ShouldSucceed();
        PositionOf(gulf).Should().Be(GeoPoint.TryCreate(0, 0));

        (await RemoveAsync(_world.Me, gulf)).ShouldSucceed();
        PositionOf(gulf).Should().BeNull();
        (await RemoveAsync(_world.Me, gulf)).ShouldSucceed();
    }

    [TestMethod]
    [DataRow(WishKind.Place, true)]
    [DataRow(WishKind.Activity, true)]
    [DataRow(WishKind.Lodging, true)]
    [DataRow(WishKind.Unclassified, false)]
    [DataRow(WishKind.Time, false)]
    [DataRow(WishKind.Transport, false)]
    [DataRow(WishKind.Theme, false)]
    public async Task GiveAsync_ByType_OnlyThoseThatAreSomewhere(WishKind kind, bool isAccepted)
    {
        var wish = AddWish(kind);

        var result = await GiveAsync(_world.Me, wish, COORDINATES);

        if (isAccepted)
        {
            result.ShouldSucceed();
        }
        else
        {
            result.ShouldFailWith(TripsErrors.CannotHavePosition);
        }

        PositionOf(wish).Should().Be(isAccepted ? _point : null);
    }

    [TestMethod]
    public void CanHavePosition_EveryType_IsTestedAbove() => Enum.GetValues<WishKind>().Should().HaveCount(7);

    [TestMethod]
    [DataRow(WishStatus.New)]
    [DataRow(WishStatus.ToWorkOn)]
    [DataRow(WishStatus.Selected)]
    [DataRow(WishStatus.Rejected)]
    public async Task GiveAndRemove_WhateverTheStatus_AreAccepted(WishStatus status)
    {
        var wish = _world.AddWish(_world.AddTripOfMyGroup(), "Gulf", WishKind.Place, status: status);

        (await GiveAsync(_world.Me, wish, COORDINATES)).ShouldSucceed();
        (await RemoveAsync(_world.Me, wish)).ShouldSucceed();
    }

    [TestMethod]
    public async Task GiveAsync_TypeChangedByAnotherMemberMeanwhile_IsRefused()
    {
        var gulf = AddWish(WishKind.Place);
        _world.Wishes.BeforeNextChange = () => UpdateAsync(gulf, WishKind.Theme);

        (await GiveAsync(_world.Me, gulf, COORDINATES)).ShouldFailWith(TripsErrors.CannotHavePosition);

        PositionOf(gulf).Should().BeNull();
    }

    [TestMethod]
    public async Task GiveAsync_CoordinatesRefused_KeepsTheFormerPosition()
    {
        var gulf = AddWish(WishKind.Place);
        await GiveAsync(_world.Me, gulf, COORDINATES);

        (await GiveAsync(_world.Me, gulf, "95, 10"))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.COORDINATES_FIELD, TripsErrors.OUT_OF_RANGE));

        PositionOf(gulf).Should().Be(_point);
    }

    [TestMethod]
    [DataRow(WishKind.Activity, true)]
    [DataRow(WishKind.Lodging, true)]
    [DataRow(WishKind.Theme, false)]
    [DataRow(WishKind.Unclassified, false)]
    public async Task UpdateAsync_AnotherType_KeepsThePositionOnlyWhenThatTypeHasOne(WishKind kind, bool isKept)
    {
        var gulf = AddWish(WishKind.Place);
        await GiveAsync(_world.Me, gulf, COORDINATES);

        await UpdateAsync(gulf, kind);

        PositionOf(gulf).Should().Be(isKept ? _point : null);
    }

    [TestMethod]
    public async Task AttachAsync_ToAPlaceWithAPosition_DoesNotTakeIt()
    {
        var trip = _world.AddTripOfMyGroup();
        var gulf = _world.AddWish(trip, "Gulf", WishKind.Place, extras: WishExtras.None with { Position = _point });
        var kayak = _world.AddWish(trip, "Kayak", WishKind.Activity);

        await _world.Wishes.AttachAsync(kayak.Id, gulf.Id, CancellationToken.None);

        PositionOf(kayak).Should().BeNull();
    }

    [TestMethod]
    public async Task Changes_MemberOfAnotherGroup_ReceivesWishNotFoundWhateverTheRequest()
    {
        var gulf = AddWish(WishKind.Place);
        await GiveAsync(_world.Me, gulf, COORDINATES);

        (await GiveAsync(_world.MemberC, gulf, "0, 0")).ShouldFailWith(TripsErrors.WishNotFound);
        (await GiveAsync(_world.MemberC, gulf, "nonsense")).ShouldFailWith(TripsErrors.WishNotFound);
        (await RemoveAsync(_world.MemberC, gulf)).ShouldFailWith(TripsErrors.WishNotFound);

        PositionOf(gulf).Should().Be(_point);
    }

    [TestMethod]
    public void Command_WrittenAsText_ShowsNothingOfWhatWasTyped() =>
        new GiveWishPosition.Command(_world.Me, WishId.New(), "secret place").ToString().Should().NotContain("secret");

    #endregion Public Methods

    #region Private Methods

    private Wish AddWish(WishKind kind) => _world.AddWish(_world.AddTripOfMyGroup(), "Gulf", kind);

    private Task<Result<Unit>> GiveAsync(UserId caller, Wish wish, string? coordinates) =>
        new GiveWishPosition(_world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish.Id, coordinates), CancellationToken.None);

    private GeoPoint? PositionOf(Wish wish) => _world.Wishes.Find(wish.Id)!.Position;

    private Task<Result<Unit>> RemoveAsync(UserId caller, Wish wish) =>
        new RemoveWishPosition(_world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish.Id), CancellationToken.None);

    private Task<Result<Unit>> UpdateAsync(Wish wish, WishKind kind) =>
        _world.Wishes.UpdateAsync(wish.Id, new WishDetails("Gulf", kind), CancellationToken.None);

    #endregion Private Methods
}
