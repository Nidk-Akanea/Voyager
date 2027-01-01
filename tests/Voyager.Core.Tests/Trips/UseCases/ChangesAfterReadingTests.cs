using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

/// <summary>
/// Two members who change a wish at the same time, each saying what they read first: different parts are both kept, and the
/// same part is never erased without its second author knowing it (spec docs/specs/projet-design-et-ambiance.md, "La page
/// d'une envie", rules 4 and 5).
/// </summary>
[TestClass]
public sealed class ChangesAfterReadingTests
{
    #region Fields

    private const string ADDRESS = "https://example.org/kayak";

    private static readonly WishPeriod _july = new(null, null, 7);
    private static readonly WishPeriod _august = new(null, null, 8);
    private static readonly WishDuration _week = new(WishDurationKind.Week);
    private static readonly GeoPoint _gulf = GeoPoint.TryCreate(47.5622m, -2.8371m)!;
    private static readonly GeoPoint _cove = GeoPoint.TryCreate(47.6m, -2.9m)!;

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task UpdateAsync_TextAndTypeByTwoMembers_KeepsBoth()
    {
        var read = new WishDetails("Kayak", WishKind.Activity);
        var wish = AddWish(read);

        (await UpdateAsync(_world.MemberB, wish, read with { Kind = WishKind.Theme }, read)).ShouldSucceed();
        (await UpdateAsync(_world.Me, wish, read with { Text = " Sea kayak " }, read)).ShouldSucceed();

        Now(wish).Details.Should().Be(new WishDetails("Sea kayak", WishKind.Theme));
    }

    [TestMethod]
    public async Task UpdateAsync_SameTextOrTypeChangedMeanwhile_IsRefusedUntilItIsReadAgain()
    {
        var read = new WishDetails("Kayak", WishKind.Activity);
        var theirs = new WishDetails("Canoe", WishKind.Theme);
        var wish = AddWish(read);
        _world.Wishes.BeforeNextChange = () =>
            _world.Wishes.UpdateAsync(wish.Id, theirs, CancellationToken.None);

        (await UpdateAsync(_world.Me, wish, read with { Text = "Sea kayak" }, read)).ShouldFailWith(TripsErrors.TextChanged);
        (await UpdateAsync(_world.Me, wish, read with { Kind = WishKind.Lodging }, read))
            .ShouldFailWith(TripsErrors.KindChanged);
        Now(wish).Details.Should().Be(theirs);

        (await UpdateAsync(_world.Me, wish, theirs with { Text = "Sea kayak" }, theirs)).ShouldSucceed();
        Now(wish).Text.Should().Be("Sea kayak");
    }

    [TestMethod]
    public async Task UpdateAsync_TypeLeftAlone_DoesNotUndoWhatTheNewOneAllows()
    {
        var read = new WishDetails("This summer", WishKind.Activity);
        var wish = AddWish(read);
        await UpdateAsync(_world.MemberB, wish, read with { Kind = WishKind.Time }, read);
        (await ChangeTimingAsync(wish, new WishTiming(_july, null), WishTiming.None)).ShouldSucceed();

        (await UpdateAsync(_world.Me, wish, read with { Text = "In July" }, read)).ShouldSucceed();

        Now(wish).Timing.Should().Be(new WishTiming(_july, null));
    }

    [TestMethod]
    public async Task ChangeTimingAsync_PeriodAndDurationByTwoMembers_KeepsBothButNotTwoPeriods()
    {
        var wish = AddWish(new WishDetails("This summer", WishKind.Time));

        (await ChangeTimingAsync(wish, new WishTiming(null, _week), WishTiming.None)).ShouldSucceed();
        (await ChangeTimingAsync(wish, new WishTiming(_july, null), WishTiming.None)).ShouldSucceed();
        Now(wish).Timing.Should().Be(new WishTiming(_july, _week));

        (await ChangeTimingAsync(wish, new WishTiming(_august, null), WishTiming.None))
            .ShouldFailWith(TripsErrors.PeriodChanged);
        (await ChangeTimingAsync(
                wish, new WishTiming(null, new WishDuration(WishDurationKind.Days, 10)), WishTiming.None))
            .ShouldFailWith(TripsErrors.DurationChanged);
        Now(wish).Timing.Should().Be(new WishTiming(_july, _week));
    }

    [TestMethod]
    public async Task Position_ChangedMeanwhile_IsNeitherReplacedNorRemoved()
    {
        var wish = AddWish(new WishDetails("Gulf", WishKind.Place));
        var none = new ReadValue<GeoPoint?>(null);

        (await GiveAsync(wish, "47.5622, -2.8371", none)).ShouldSucceed();
        (await GiveAsync(wish, "47.5622, -2.8371", none)).ShouldSucceed();
        (await GiveAsync(wish, "47.6, -2.9", none)).ShouldFailWith(TripsErrors.PositionChanged);
        (await RemoveAsync(wish, new ReadValue<GeoPoint?>(_cove))).ShouldFailWith(TripsErrors.PositionChanged);
        Now(wish).Position.Should().Be(_gulf);

        (await RemoveAsync(wish, new ReadValue<GeoPoint?>(_gulf))).ShouldSucceed();
        (await RemoveAsync(wish, new ReadValue<GeoPoint?>(_gulf))).ShouldSucceed();
        Now(wish).Position.Should().BeNull();
    }

    [TestMethod]
    public async Task CorrectLinkAsync_ChangedMeanwhile_IsRefusedEvenWhenOnlyItsNameDid()
    {
        var wish = AddWish(new WishDetails("Kayak", WishKind.Activity));
        var id = WishLinkId.New();
        await new AddWishLink(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups, _world.Clock)
            .ExecuteAsync(new(_world.Me, wish.Id, id, ADDRESS, null), CancellationToken.None);
        var read = new WishLinkText(ADDRESS, null);

        (await CorrectLinkAsync(ADDRESS, "Hours")).ShouldSucceed();
        (await CorrectLinkAsync(ADDRESS, "Hours")).ShouldSucceed();
        (await CorrectLinkAsync("https://example.org/canoe", null)).ShouldFailWith(TripsErrors.LinkChanged);
        (await CorrectLinkAsync(ADDRESS, null)).ShouldSucceed();

        Now(wish).Links.All.Should().ContainSingle().Which.Says.Should().Be(new WishLinkText(ADDRESS, "Hours"));

        Task<Result<Unit>> CorrectLinkAsync(string address, string? name) =>
            new CorrectWishLink(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
                .ExecuteAsync(new(_world.Me, wish.Id, id, address, name, read), CancellationToken.None);
    }

    [TestMethod]
    public async Task CaptionAsync_ChangedMeanwhile_IsRefused()
    {
        var wish = AddWish(new WishDetails("Kayak", WishKind.Activity));
        var id = WishImageId.New();
        await new AddWishImage(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups, _world.Clock)
            .ExecuteAsync(new(_world.Me, wish.Id, id, WebPBuilder.Image(), WebPBuilder.Image(32, 24)), CancellationToken.None);

        (await CaptionAsync("The beach")).ShouldSucceed();
        (await CaptionAsync("The bay")).ShouldFailWith(TripsErrors.CaptionChanged);

        Now(wish).Images.All.Should().ContainSingle().Which.Caption.Should().Be("The beach");

        Task<Result<Unit>> CaptionAsync(string caption) =>
            new CaptionWishImage(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
                .ExecuteAsync(new(_world.Me, wish.Id, id, caption, new ReadValue<string?>(null)), CancellationToken.None);
    }

    [TestMethod]
    public async Task RenameAttachmentAsync_ChangedMeanwhile_IsRefused()
    {
        var wish = AddWish(new WishDetails("Kayak", WishKind.Activity));
        var id = WishAttachmentId.New();
        await new AddWishAttachment(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups, _world.Clock)
            .ExecuteAsync(new(_world.Me, wish.Id, id, "programme.pdf", PdfBuilder.Bytes()), CancellationToken.None);
        var read = new ReadValue<string>(Now(wish).Attachments.All[0].Name);

        (await RenameAsync("Prices")).ShouldSucceed();
        (await RenameAsync("Hours")).ShouldFailWith(TripsErrors.AttachmentNameChanged);

        Now(wish).Attachments.All.Should().ContainSingle().Which.Name.Should().Be("Prices");

        Task<Result<Unit>> RenameAsync(string name) =>
            new RenameWishAttachment(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
                .ExecuteAsync(new(_world.Me, wish.Id, id, name, read), CancellationToken.None);
    }

    #endregion Public Methods

    #region Private Methods

    private Wish AddWish(WishDetails details) =>
        _world.AddWish(_world.AddTripOfMyGroup(), details.Text!, details.Kind);

    private Task<Result<Unit>> ChangeTimingAsync(Wish wish, WishTiming timing, WishTiming read) =>
        new ChangeWishTiming(_world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(_world.Me, wish.Id, timing, read), CancellationToken.None);

    private Task<Result<Unit>> GiveAsync(Wish wish, string coordinates, ReadValue<GeoPoint?> read) =>
        new GiveWishPosition(_world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(_world.Me, wish.Id, coordinates, read), CancellationToken.None);

    private Wish Now(Wish wish) => _world.Wishes.Find(wish.Id)!;

    private Task<Result<Unit>> RemoveAsync(Wish wish, ReadValue<GeoPoint?> read) =>
        new RemoveWishPosition(_world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(_world.Me, wish.Id, read), CancellationToken.None);

    private Task<Result<Wish>> UpdateAsync(UserId caller, Wish wish, WishDetails details, WishDetails read) =>
        new UpdateWish(_world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish.Id, details, read), CancellationToken.None);

    #endregion Private Methods
}
