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

        var wish = Create(new WishDetails("Golfe du Morbihan", WishKind.Unclassified), trip, author).ShouldSucceed();

        wish.Text.Should().Be("Golfe du Morbihan");
        wish.Note.Should().Be(WishNote.None);
        wish.Kind.Should().Be(WishKind.Unclassified);
        wish.DestinationId.Should().BeNull();
        wish.AuthorId.Should().Be(author);
        wish.TripId.Should().Be(trip);
        wish.CreatedAt.Should().Be(_now);
    }

    [TestMethod]
    public void Create_InstantFinerThanAMicrosecond_IsCutToTheMicrosecond()
    {
        var details = new WishDetails("Kayak", WishKind.Activity);

        var wish = Wish.Create(WishId.New(), TripId.New(), UserId.New(), _now.PlusTicks(1_234_567), details).ShouldSucceed();

        wish.CreatedAt.Should().Be(_now.PlusTicks(1_234_560), "the storage keeps no more: the wish reads back the same");
    }

    [TestMethod]
    public void Create_TextWithSpacesAndControls_IsCleaned()
    {
        var wish = Create(new WishDetails("  Kayak\u202E ", WishKind.Activity)).ShouldSucceed();

        wish.Text.Should().Be("Kayak");
        wish.Kind.Should().Be(WishKind.Activity);
    }

    [TestMethod]
    [DataRow(null)]
    [DataRow("")]
    [DataRow("   ")]
    [DataRow("\u200B")]
    public void Create_MissingOrBlankText_IsRefused(string? text)
    {
        Create(new WishDetails(text, WishKind.Theme)).ShouldFailWith(TripsErrors.Invalid(TripsErrors.TEXT_FIELD, TripsErrors.REQUIRED));
    }

    [TestMethod]
    public void Create_TextOf200Characters_IsKeptAndOf201_IsRefused()
    {
        Create(new WishDetails(new string('a', 200), WishKind.Theme)).ShouldSucceed();
        Create(new WishDetails(new string('a', 201), WishKind.Theme))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.TEXT_FIELD, TripsErrors.TOO_LONG));
    }

    [TestMethod]
    public void Create_TypeThatDoesNotExist_IsRefused()
    {
        Create(new WishDetails("Kayak", (WishKind)42)).ShouldFailWith(TripsErrors.Invalid(TripsErrors.KIND_FIELD, TripsErrors.MALFORMED));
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
        var wish = Create(new WishDetails("Lisbon", kind)).ShouldSucceed();

        wish.CanHoldWishes.Should().Be(holdsWishes);
        wish.CanBeAttached.Should().Be(isAttached);
    }

    [TestMethod]
    public void Details_WriteNothingOfWhatTheyHold()
    {
        new WishDetails("Birthday of Child C", WishKind.Activity).ToString().Should().Be("WishDetails");
    }

    #endregion Public Methods

    #region Private Methods

    private static Result<Wish> Create(WishDetails details, TripId? trip = null, UserId? author = null) =>
        Wish.Create(WishId.New(), trip ?? TripId.New(), author ?? UserId.New(), _now, details);

    #endregion Private Methods
}
