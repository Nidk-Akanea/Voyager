using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class WishTests
{
    #region Fields

    private static readonly Instant _now = Instant.FromUtc(2026, 12, 20, 9, 0);

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public void Create_TextOnly_IsUnclassifiedWithoutNoteAndAttachedToNothing()
    {
        var author = UserId.New();
        var trip = TripId.New();

        var wish = Create(new WishDetails("Golfe du Morbihan", null, WishKind.Unclassified), trip, author).ShouldSucceed();

        wish.Text.Should().Be("Golfe du Morbihan");
        wish.Note.Should().BeNull();
        wish.Kind.Should().Be(WishKind.Unclassified);
        wish.DestinationId.Should().BeNull();
        wish.AuthorId.Should().Be(author);
        wish.TripId.Should().Be(trip);
        wish.CreatedAt.Should().Be(_now);
    }

    [TestMethod]
    public void Create_InstantFinerThanAMicrosecond_IsCutToTheMicrosecond()
    {
        var details = new WishDetails("Kayak", null, WishKind.Activity);

        var wish = Wish.Create(WishId.New(), TripId.New(), UserId.New(), _now.PlusTicks(1_234_567), details).ShouldSucceed();

        wish.CreatedAt.Should().Be(_now.PlusTicks(1_234_560), "the storage keeps no more: the wish reads back the same");
    }

    [TestMethod]
    public void Create_TextAndNoteWithSpacesAndControls_AreCleanedAndTheNoteKeepsItsLineBreaks()
    {
        var wish = Create(new WishDetails("  Kayak\u202E ", " Rather in July\r\nwith Child C\u0007 ", WishKind.Activity)).ShouldSucceed();

        wish.Text.Should().Be("Kayak");
        wish.Note.Should().Be("Rather in July\nwith Child C");
        wish.Kind.Should().Be(WishKind.Activity);
    }

    [TestMethod]
    [DataRow(null)]
    [DataRow("")]
    [DataRow("   ")]
    [DataRow("\u200B")]
    public void Create_MissingOrBlankText_IsRefused(string? text)
    {
        Create(new WishDetails(text, null, WishKind.Theme)).ShouldFailWith(TripsErrors.Invalid(TripsErrors.TEXT_FIELD, TripsErrors.REQUIRED));
    }

    [TestMethod]
    public void Create_TextOf200Characters_IsKeptAndOf201_IsRefused()
    {
        Create(new WishDetails(new string('a', 200), null, WishKind.Theme)).ShouldSucceed();
        Create(new WishDetails(new string('a', 201), null, WishKind.Theme))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.TEXT_FIELD, TripsErrors.TOO_LONG));
    }

    [TestMethod]
    public void Create_NoteOf1000Characters_IsKeptAndOf1001_IsRefused()
    {
        Create(new WishDetails("Kayak", new string('a', 1000), WishKind.Activity)).ShouldSucceed();
        Create(new WishDetails("Kayak", new string('a', 1001), WishKind.Activity))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.NOTE_FIELD, TripsErrors.TOO_LONG));
    }

    [TestMethod]
    public void Create_BlankNote_IsNoNote()
    {
        Create(new WishDetails("Kayak", " \n ", WishKind.Activity)).ShouldSucceed().Note.Should().BeNull();
    }

    [TestMethod]
    public void Create_TypeThatDoesNotExist_IsRefused()
    {
        Create(new WishDetails("Kayak", null, (WishKind)42)).ShouldFailWith(TripsErrors.Invalid(TripsErrors.KIND_FIELD, TripsErrors.MALFORMED));
    }

    [TestMethod]
    [DataRow(WishKind.Unclassified, false, false)]
    [DataRow(WishKind.Theme, false, true)]
    [DataRow(WishKind.Place, true, false)]
    [DataRow(WishKind.Activity, false, true)]
    [DataRow(WishKind.Time, false, true)]
    [DataRow(WishKind.Transport, false, true)]
    [DataRow(WishKind.Lodging, false, true)]
    public void Kind_SaysWhatHoldsWishesAndWhatIsAttached(WishKind kind, bool holdsWishes, bool isAttached)
    {
        var wish = Create(new WishDetails("Lisbon", null, kind)).ShouldSucceed();

        wish.CanHoldWishes.Should().Be(holdsWishes);
        wish.CanBeAttached.Should().Be(isAttached);
    }

    [TestMethod]
    public void Details_WriteNothingOfWhatTheyHold()
    {
        new WishDetails("Birthday of Child C", "A secret", WishKind.Activity).ToString().Should().Be("WishDetails");
    }

    #endregion Public Methods

    #region Private Methods

    private static Result<Wish> Create(WishDetails details, TripId? trip = null, UserId? author = null) =>
        Wish.Create(WishId.New(), trip ?? TripId.New(), author ?? UserId.New(), _now, details);

    #endregion Private Methods
}
