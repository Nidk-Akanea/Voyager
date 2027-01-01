using System.Globalization;

using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Contracts;

/// <summary>
/// What <see cref="IWishRepository"/> promises, run on the fake of the core and on PostgreSQL (the file is linked in
/// Voyager.Persistence.Tests), so that the fake the use cases are tested with never drifts from the real storage.
/// </summary>
[TestClass]
public abstract class WishRepositoryContract
{
    private static readonly Instant _now = Instant.FromUtc(2026, 12, 23, 9, 0).PlusTicks(1_234_567);
    private static readonly GeoPoint _point = GeoPoint.TryCreate(47.562212m, -2.837112m)!;

    private static readonly FormattedText _note = FormattedText.Clean(
    [
        new(FormattedBlockKind.Paragraph, [new("Price \"seen\" at "), new("15 €", IsBold: true, IsItalic: true)]),
        new(FormattedBlockKind.Paragraph, []),
        new(FormattedBlockKind.BulletItem, [new("In July", IsItalic: true)]),
        new(FormattedBlockKind.NumberedItem, [new("Book", IsBold: true), new(" \\ pay")]),
    ])!;

    private static readonly WishTiming _summer = new(new WishPeriod(2027, WishSeason.Summer, null), new WishDuration(WishDurationKind.Days, 10));

    public static IEnumerable<object[]> Timings =>
    [
        [_summer],
        [new WishTiming(new WishPeriod(2027, null, null), new WishDuration(WishDurationKind.Weekend))],
        [new WishTiming(new WishPeriod(null, WishSeason.Winter, null), null)],
        [new WishTiming(new WishPeriod(null, null, 7), null)],
        [new WishTiming(new WishPeriod(2027, null, 12), null)],
        [new WishTiming(null, new WishDuration(WishDurationKind.Midweek))],
        [new WishTiming(null, new WishDuration(WishDurationKind.Week))],
    ];

    protected abstract IWishRepository Wishes { get; }

    [TestMethod]
    public async Task TryAdd_ThenFind_GivesTheWishBackWhole()
    {
        var trip = await NewTripAsync();
        var author = UserId.New();
        var wish = Wish.Create(WishId.New(), trip, author, _now, new WishDetails("Kayak", WishKind.Activity)).Value;

        (await Wishes.TryAddAsync(wish, CancellationToken.None)).Should().BeTrue();

        var found = await FindAsync(wish.Id);
        found.Should().BeEquivalentTo(wish);
        found.CreatedAt.Should().Be(wish.CreatedAt);
    }

    [TestMethod]
    public async Task TryAdd_SeveralWishes_KeepsTheOrderOfTheAdditionsWhateverTheIdentifiers()
    {
        var trip = await NewTripAsync();
        var first = WishId.New();
        var second = WishId.New();

        await AddAsync(trip, "Second identifier", id: second);
        await AddAsync(trip, "First identifier", id: first);

        (await ShownAsync(trip)).Should().Equal("Second identifier", "First identifier");
    }

    [TestMethod]
    public async Task TryAdd_IdentifierUsedInTheSameTrip_IsRefusedAndTheFirstStays()
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip, "Kayak");
        var same = NewWish(trip, "Surf", WishKind.Activity, kayak);

        (await Wishes.TryAddAsync(same, CancellationToken.None)).Should().BeFalse();

        (await ShownAsync(trip)).Should().Equal("Kayak");
    }

    [TestMethod]
    public async Task TryAdd_IdentifierUsedInAnotherTrip_IsRefusedAndTheFirstStays()
    {
        var trip = await NewTripAsync();
        var other = await NewTripAsync();
        var kayak = await AddAsync(trip, "Kayak");
        var same = NewWish(other, "Surf", WishKind.Activity, kayak);

        (await Wishes.TryAddAsync(same, CancellationToken.None)).Should().BeFalse();

        (await ShownAsync(trip)).Should().Equal("Kayak");
        (await ShownAsync(other)).Should().BeEmpty();
    }

    [TestMethod]
    public async Task TryAdd_TripGone_IsRefusedWithoutException()
    {
        var trip = await NewTripAsync();
        await DeleteTripAsync(trip);
        var wish = NewWish(trip, "Kayak", WishKind.Activity);

        (await Wishes.TryAddAsync(wish, CancellationToken.None)).Should().BeFalse();
        (await Wishes.FindAsync(wish.Id, CancellationToken.None)).Should().BeNull();
    }

    [TestMethod]
    public async Task Attach_ThemeAndActivity_GoAtTheEndOfTheListOfTheDestination()
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip, "Kayak", WishKind.Activity);
        var nature = await AddAsync(trip, "Rather nature", WishKind.Theme);
        var gulf = await AddAsync(trip, "Gulf", WishKind.Place);

        (await AttachAsync(nature, gulf)).Should().BeTrue();
        (await AttachAsync(kayak, gulf)).Should().BeTrue();

        (await FindAsync(kayak)).DestinationId.Should().Be(gulf);
        (await ShownAsync(trip)).Should().Equal("Gulf", "Rather nature", "Kayak");
    }

    [TestMethod]
    public async Task Attach_AlreadyThere_KeepsItsPlace()
    {
        var trip = await NewTripAsync();
        var lisbon = await AddAsync(trip, "Lisbon", WishKind.Place);
        var tram = await AddAttachedAsync(trip, "Tram 28", lisbon);
        await AddAttachedAsync(trip, "Fado", lisbon);

        (await AttachAsync(tram, lisbon)).Should().BeTrue();

        (await ShownAsync(trip)).Should().Equal("Lisbon", "Tram 28", "Fado");
    }

    [TestMethod]
    [DataRow(WishKind.Activity, WishKind.Theme)]
    [DataRow(WishKind.Activity, WishKind.Lodging)]
    [DataRow(WishKind.Activity, WishKind.Unclassified)]
    [DataRow(WishKind.Place, WishKind.Place)]
    [DataRow(WishKind.Unclassified, WishKind.Place)]
    public async Task Attach_TypesThatDoNotAllowIt_IsRefusedAndNothingChanges(WishKind kind, WishKind targetKind)
    {
        var trip = await NewTripAsync();
        var wish = await AddAsync(trip, "Wish", kind);
        var target = await AddAsync(trip, "Target", targetKind);

        (await AttachAsync(wish, target)).Should().BeFalse();

        (await FindAsync(wish)).DestinationId.Should().BeNull();
        (await ShownAsync(trip)).Should().Equal("Wish", "Target");
    }

    [TestMethod]
    public async Task Attach_DestinationOfAnotherTripOrGone_IsRefused()
    {
        var trip = await NewTripAsync();
        var other = await NewTripAsync();
        var tram = await AddAsync(trip, "Tram 28", WishKind.Activity);
        var lisbon = await AddAsync(other, "Lisbon", WishKind.Place);

        (await AttachAsync(tram, lisbon)).Should().BeFalse();
        (await AttachAsync(tram, WishId.New())).Should().BeFalse();
        (await AttachAsync(WishId.New(), lisbon)).Should().BeFalse();

        (await FindAsync(tram)).DestinationId.Should().BeNull();
    }

    [TestMethod]
    public async Task Detach_AttachedWish_GoesToTheEndOfTheMainList()
    {
        var trip = await NewTripAsync();
        var lisbon = await AddAsync(trip, "Lisbon", WishKind.Place);
        var tram = await AddAttachedAsync(trip, "Tram 28", lisbon);
        await AddAsync(trip, "Rather nature", WishKind.Theme);

        (await Wishes.DetachAsync(tram, CancellationToken.None)).Should().BeTrue();

        (await FindAsync(tram)).DestinationId.Should().BeNull();
        (await ShownAsync(trip)).Should().Equal("Lisbon", "Rather nature", "Tram 28");
    }

    [TestMethod]
    public async Task Detach_WishAttachedToNothing_KeepsItsPlace()
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip, "Kayak", WishKind.Activity);
        await AddAsync(trip, "Rather nature", WishKind.Theme);

        (await Wishes.DetachAsync(kayak, CancellationToken.None)).Should().BeTrue();

        (await ShownAsync(trip)).Should().Equal("Kayak", "Rather nature");
    }

    [TestMethod]
    [DataRow("A", 0, "A,B,C,D")]
    [DataRow("A", 1, "B,A,C,D")]
    [DataRow("A", 2, "B,C,A,D")]
    [DataRow("A", 3, "B,C,D,A")]
    [DataRow("D", 0, "D,A,B,C")]
    [DataRow("C", 1, "A,C,B,D")]
    [DataRow("B", 99, "A,C,D,B")]
    public async Task Move_ToAPlace_PutsTheWishThereAndTheOthersKeepTheirOrder(string moved, int position, string expected)
    {
        ArgumentNullException.ThrowIfNull(expected);
        var trip = await NewTripAsync();
        var other = await NewTripAsync();
        var ids = new Dictionary<string, WishId>();
        foreach (var text in new[] { "A", "B", "C", "D" })
        {
            ids[text] = await AddAsync(trip, text);
            await AddAsync(other, text);
        }

        (await Wishes.MoveAsync(ids[moved], position, CancellationToken.None)).Should().BeTrue();

        (await ShownAsync(trip)).Should().Equal(expected.Split(','));
        (await ShownAsync(other)).Should().Equal("A", "B", "C", "D");
    }

    [TestMethod]
    public async Task Move_AfterDeletionsAndMoves_CountsThePlacesOfTheWishesThatRemain()
    {
        var trip = await NewTripAsync();
        var a = await AddAsync(trip, "A");
        var b = await AddAsync(trip, "B");
        await AddAsync(trip, "C");
        var d = await AddAsync(trip, "D");
        await Wishes.DeleteAsync(b, CancellationToken.None);
        await Wishes.MoveAsync(d, 0, CancellationToken.None);

        await Wishes.MoveAsync(a, 2, CancellationToken.None);
        await AddAsync(trip, "E");

        (await ShownAsync(trip)).Should().Equal("D", "C", "A", "E");
    }

    [TestMethod]
    public async Task Move_AttachedWish_StaysInTheListOfItsDestination()
    {
        var trip = await NewTripAsync();
        await AddAsync(trip, "Rather nature", WishKind.Theme);
        var lisbon = await AddAsync(trip, "Lisbon", WishKind.Place);
        await AddAttachedAsync(trip, "Tram 28", lisbon);
        var fado = await AddAttachedAsync(trip, "Fado", lisbon);

        await Wishes.MoveAsync(fado, 0, CancellationToken.None);
        await Wishes.MoveAsync(lisbon, 0, CancellationToken.None);

        (await ShownAsync(trip)).Should().Equal("Lisbon", "Fado", "Tram 28", "Rather nature");
    }

    [TestMethod]
    public async Task Update_TextAndType_ChangesOnlyThose()
    {
        var trip = await NewTripAsync();
        var lisbon = await AddAsync(trip, "Lisbon", WishKind.Place);
        var tram = await AddAttachedAsync(trip, "Tram 28", lisbon);
        await AddAttachedAsync(trip, "Fado", lisbon);
        var before = await FindAsync(tram);

        await Wishes.UpdateAsync(tram, new WishDetails("Trams", WishKind.Theme), CancellationToken.None);

        (await FindAsync(tram)).Should().BeEquivalentTo(
            Wish.Restore(
                before.Id,
                before.TripId,
                before.AuthorId,
                before.CreatedAt,
                new WishDetails("Trams", WishKind.Theme),
                lisbon,
                before.Extras,
                before.Standing));
        (await ShownAsync(trip)).Should().Equal("Lisbon", "Trams", "Fado");
    }

    [TestMethod]
    [DataRow("47.562212", "-2.837112")]
    [DataRow("0", "0")]
    [DataRow("-90", "180")]
    [DataRow("90", "-180")]
    public async Task ChangePosition_GivesItBackExactlyThenRemovesIt(string latitude, string longitude)
    {
        var gulf = await AddAsync(await NewTripAsync(), "Gulf", WishKind.Place);
        var before = await FindAsync(gulf);
        var position = GeoPoint.TryCreate(
            decimal.Parse(latitude, CultureInfo.InvariantCulture),
            decimal.Parse(longitude, CultureInfo.InvariantCulture))!;

        (await Wishes.ChangePositionAsync(gulf, position, CancellationToken.None)).ShouldSucceed();
        (await FindAsync(gulf)).Should().BeEquivalentTo(before.WithExtras(before.Extras with { Position = position }));

        (await Wishes.ChangePositionAsync(gulf, position: null, CancellationToken.None)).ShouldSucceed();
        (await FindAsync(gulf)).Should().BeEquivalentTo(before);
    }

    [TestMethod]
    public async Task ChangePosition_TypeWithoutPosition_IsRefusedButRemovingIsNot()
    {
        var train = await AddAsync(await NewTripAsync(), "Night train", WishKind.Transport);

        (await Wishes.ChangePositionAsync(train, _point, CancellationToken.None)).ShouldFailWith(TripsErrors.CannotHavePosition);
        (await FindAsync(train)).Position.Should().BeNull();
        (await Wishes.ChangePositionAsync(train, position: null, CancellationToken.None)).ShouldSucceed();
    }

    [TestMethod]
    public async Task ChangePosition_UnknownWish_IsRefusedAsNotFound() =>
        (await Wishes.ChangePositionAsync(WishId.New(), _point, CancellationToken.None))
            .ShouldFailWith(TripsErrors.WishNotFound);

    [TestMethod]
    [DataRow(WishKind.Lodging, true)]
    [DataRow(WishKind.Theme, false)]
    public async Task Update_AnotherType_KeepsThePositionOnlyWhenThatTypeHasOne(WishKind kind, bool isKept)
    {
        var gulf = await AddAsync(await NewTripAsync(), "Gulf", WishKind.Place);
        await Wishes.ChangePositionAsync(gulf, _point, CancellationToken.None);

        await Wishes.UpdateAsync(gulf, new WishDetails("Gulf", kind), CancellationToken.None);

        (await FindAsync(gulf)).Position.Should().Be(isKept ? _point : null);
    }

    [TestMethod]
    public async Task ChangeNote_GivesItBackThenRemovesIt()
    {
        var kayak = await AddAsync(await NewTripAsync(), "Kayak", WishKind.Activity);
        var before = await FindAsync(kayak);

        (await Wishes.ChangeNoteAsync(kayak, _note, 0, CancellationToken.None)).ShouldSucceed();
        (await FindAsync(kayak)).Should().BeEquivalentTo(before.WithExtras(before.Extras with { Note = new WishNote(_note, 1) }));

        (await Wishes.ChangeNoteAsync(kayak, null, 1, CancellationToken.None)).ShouldSucceed();
        (await FindAsync(kayak)).Note.Should().Be(new WishNote(null, 2));
    }

    [TestMethod]
    public async Task ChangeNote_ChangedSinceItWasRead_IsRefusedAndNothingIsWritten()
    {
        var kayak = await AddAsync(await NewTripAsync(), "Kayak", WishKind.Activity);
        (await Wishes.ChangeNoteAsync(kayak, _note, 0, CancellationToken.None)).ShouldSucceed();

        (await Wishes.ChangeNoteAsync(kayak, null, 0, CancellationToken.None)).ShouldFailWith(TripsErrors.NoteChanged);
        (await Wishes.ChangeNoteAsync(kayak, _note, 0, CancellationToken.None)).ShouldSucceed();

        (await FindAsync(kayak)).Note.Should().Be(new WishNote(_note, 1), "sent again, the same note changes nothing");
    }

    [TestMethod]
    public async Task ChangeNote_UnknownWish_IsRefusedAsNotFound() =>
        (await Wishes.ChangeNoteAsync(WishId.New(), _note, 0, CancellationToken.None)).ShouldFailWith(TripsErrors.WishNotFound);

    [TestMethod]
    public async Task Update_AnyType_KeepsTheNote()
    {
        var summer = await AddAsync(await NewTripAsync(), "This summer", WishKind.Time);
        await Wishes.ChangeNoteAsync(summer, _note, 0, CancellationToken.None);

        await Wishes.UpdateAsync(summer, new WishDetails("Summer", WishKind.Theme), CancellationToken.None);

        (await FindAsync(summer)).Note.Should().Be(new WishNote(_note, 1));
    }

    [TestMethod]
    [DynamicData(nameof(Timings))]
    public async Task ChangeTiming_GivesItBackThenRemovesIt(WishTiming timing)
    {
        var summer = await AddAsync(await NewTripAsync(), "This summer", WishKind.Time);
        var before = await FindAsync(summer);

        (await Wishes.ChangeTimingAsync(summer, timing, CancellationToken.None)).ShouldSucceed();
        (await FindAsync(summer)).Should().BeEquivalentTo(before.WithExtras(before.Extras with { Timing = timing }));

        (await Wishes.ChangeTimingAsync(summer, WishTiming.None, CancellationToken.None)).ShouldSucceed();
        (await FindAsync(summer)).Should().BeEquivalentTo(before);
    }

    [TestMethod]
    public async Task ChangeTiming_TypeWithoutTiming_IsRefusedButRemovingIsNot()
    {
        var train = await AddAsync(await NewTripAsync(), "Night train", WishKind.Transport);

        (await Wishes.ChangeTimingAsync(train, _summer, CancellationToken.None)).ShouldFailWith(TripsErrors.CannotHaveTiming);
        (await FindAsync(train)).Timing.Should().Be(WishTiming.None);
        (await Wishes.ChangeTimingAsync(train, WishTiming.None, CancellationToken.None)).ShouldSucceed();
    }

    [TestMethod]
    public async Task ChangeTiming_UnknownWish_IsRefusedAsNotFound() =>
        (await Wishes.ChangeTimingAsync(WishId.New(), _summer, CancellationToken.None))
            .ShouldFailWith(TripsErrors.WishNotFound);

    [TestMethod]
    [DataRow(WishKind.Time, true)]
    [DataRow(WishKind.Theme, false)]
    public async Task Update_AnotherType_KeepsTheTimingOnlyWhenThatTypeHasOne(WishKind kind, bool isKept)
    {
        var summer = await AddAsync(await NewTripAsync(), "This summer", WishKind.Time);
        await Wishes.ChangeTimingAsync(summer, _summer, CancellationToken.None);

        await Wishes.UpdateAsync(summer, new WishDetails("Summer", kind), CancellationToken.None);

        (await FindAsync(summer)).Timing.Should().Be(isKept ? _summer : WishTiming.None);
    }

    [TestMethod]
    public async Task Changes_MadeFromWhatIsNoLongerThere_AreRefusedAndNothingIsWritten()
    {
        var trip = await NewTripAsync();
        var gulf = await AddAsync(trip, "Gulf", WishKind.Place);
        var summer = await AddAsync(trip, "Summer", WishKind.Time);
        var point = GeoPoint.TryCreate(47.5m, -2.8m)!;
        await Wishes.ChangePositionAsync(gulf, point, CancellationToken.None);
        await Wishes.ChangeTimingAsync(summer, _summer, CancellationToken.None);
        var before = (await FindAsync(gulf), await FindAsync(summer));

        (await Wishes.ChangePositionAsync(gulf, null, new ReadValue<GeoPoint?>(GeoPoint.TryCreate(1, 1)), CancellationToken.None))
            .ShouldFailWith(TripsErrors.PositionChanged);
        (await Wishes.ChangeTimingAsync(
                summer, new WishTiming(new WishPeriod(2030, null, null), null), WishTiming.None, CancellationToken.None))
            .ShouldFailWith(TripsErrors.PeriodChanged);
        (await Wishes.UpdateAsync(
                gulf, new WishDetails("Bay", WishKind.Place), new WishDetails("Cove", WishKind.Place), CancellationToken.None))
            .ShouldFailWith(TripsErrors.TextChanged);

        (await FindAsync(gulf), await FindAsync(summer)).Should().BeEquivalentTo(before);
    }

    [TestMethod]
    [DataRow(WishKind.Activity)]
    [DataRow(WishKind.Unclassified)]
    public async Task Update_DestinationThatIsNoLongerOne_DetachesItsWishesToTheEndInTheirOrder(WishKind kind)
    {
        var trip = await NewTripAsync();
        var lisbon = await AddAsync(trip, "Lisbon", WishKind.Place);
        await AddAttachedAsync(trip, "Tram 28", lisbon);
        var fado = await AddAttachedAsync(trip, "Fado", lisbon);
        await AddAsync(trip, "Rather nature", WishKind.Theme);
        await Wishes.MoveAsync(fado, 0, CancellationToken.None);

        await Wishes.UpdateAsync(lisbon, new WishDetails("Lisbon", kind), CancellationToken.None);

        (await ShownAsync(trip)).Should().Equal("Lisbon", "Rather nature", "Fado", "Tram 28");
        (await Wishes.ListByTripAsync(trip, CancellationToken.None)).Should().OnlyContain(wish => wish.DestinationId == null);
    }

    [TestMethod]
    public async Task Update_DestinationThatStaysOne_KeepsItsWishes()
    {
        var trip = await NewTripAsync();
        var lisbon = await AddAsync(trip, "Lisbon", WishKind.Place);
        await AddAttachedAsync(trip, "Tram 28", lisbon);
        await AddAsync(trip, "Rather nature", WishKind.Theme);

        await Wishes.UpdateAsync(lisbon, new WishDetails("Lisboa", WishKind.Place), CancellationToken.None);

        (await ShownAsync(trip)).Should().Equal("Lisboa", "Tram 28", "Rather nature");
    }

    [TestMethod]
    [DataRow(WishKind.Place)]
    [DataRow(WishKind.Unclassified)]
    public async Task Update_AttachedWishThatMayNoLongerBe_IsDetached(WishKind kind)
    {
        var trip = await NewTripAsync();
        var lisbon = await AddAsync(trip, "Lisbon", WishKind.Place);
        var sintra = await AddAttachedAsync(trip, "Sintra", lisbon);
        await AddAsync(trip, "Rather nature", WishKind.Theme);

        await Wishes.UpdateAsync(sintra, new WishDetails("Sintra", kind), CancellationToken.None);

        (await FindAsync(sintra)).DestinationId.Should().BeNull();
        (await ShownAsync(trip)).Should().Equal("Lisbon", "Rather nature", "Sintra");
    }

    [TestMethod]
    public async Task Delete_Destination_DetachesItsWishesToTheEndInTheirOrder()
    {
        var trip = await NewTripAsync();
        var lisbon = await AddAsync(trip, "Lisbon", WishKind.Place);
        await AddAttachedAsync(trip, "Tram 28", lisbon);
        await AddAsync(trip, "Rather nature", WishKind.Theme);
        await AddAttachedAsync(trip, "Fado", lisbon);

        await Wishes.DeleteAsync(lisbon, CancellationToken.None);

        (await Wishes.FindAsync(lisbon, CancellationToken.None)).Should().BeNull();
        (await ShownAsync(trip)).Should().Equal("Rather nature", "Tram 28", "Fado");
    }

    [TestMethod]
    public async Task DeleteTrip_WithAttachedWishes_DeletesOnlyItsWishes()
    {
        var trip = await NewTripAsync();
        var other = await NewTripAsync();
        var lisbon = await AddAsync(trip, "Lisbon", WishKind.Place);
        var tram = await AddAttachedAsync(trip, "Tram 28", lisbon);
        await AddAsync(other, "Porto", WishKind.Place);

        await DeleteTripAsync(trip);

        (await Wishes.FindAsync(lisbon, CancellationToken.None)).Should().BeNull();
        (await Wishes.FindAsync(tram, CancellationToken.None)).Should().BeNull();
        (await ShownAsync(other)).Should().Equal("Porto");
    }

    [TestMethod]
    public async Task Changes_WishThatIsGone_DoNothing()
    {
        var gone = WishId.New();

        (await Wishes.MoveAsync(gone, 0, CancellationToken.None)).Should().BeFalse();
        (await Wishes.DetachAsync(gone, CancellationToken.None)).Should().BeFalse();
        await Wishes.UpdateAsync(gone, new WishDetails("Kayak", WishKind.Activity), CancellationToken.None);
        await Wishes.DeleteAsync(gone, CancellationToken.None);

        (await Wishes.FindAsync(gone, CancellationToken.None)).Should().BeNull();
    }

    protected abstract Task DeleteTripAsync(TripId trip);

    protected abstract Task<TripId> NewTripAsync();

    private static Wish NewWish(TripId trip, string text, WishKind kind, WishId? id = null) =>
        Wish.Create(id ?? WishId.New(), trip, UserId.New(), _now, new WishDetails(text, kind)).Value;

    private async Task<WishId> AddAsync(TripId trip, string text, WishKind kind = WishKind.Unclassified, WishId? id = null)
    {
        var wish = NewWish(trip, text, kind, id);
        (await Wishes.TryAddAsync(wish, CancellationToken.None)).Should().BeTrue("the wish is made to be kept");
        return wish.Id;
    }

    private async Task<WishId> AddAttachedAsync(TripId trip, string text, WishId destination)
    {
        var id = await AddAsync(trip, text, WishKind.Activity);
        (await AttachAsync(id, destination)).Should().BeTrue("the wish is made to be attached");
        return id;
    }

    private Task<bool> AttachAsync(WishId wish, WishId destination) => Wishes.AttachAsync(wish, destination, CancellationToken.None);

    private async Task<Wish> FindAsync(WishId id) =>
        await Wishes.FindAsync(id, CancellationToken.None) ?? throw new AssertFailedException("The wish is expected to exist.");

    private async Task<IEnumerable<string>> ShownAsync(TripId trip) =>
        WishList.Arrange(await Wishes.ListByTripAsync(trip, CancellationToken.None)).Select(wish => wish.Text);
}
