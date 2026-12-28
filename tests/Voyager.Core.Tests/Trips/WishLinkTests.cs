using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class WishLinkTests
{
    #region Fields

    private static readonly Instant _now = Instant.FromUtc(2026, 12, 28, 9, 0);

    private readonly UserId _me = UserId.New();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public void Create_AddressAndName_AreCleanedAndKept()
    {
        var link = Create("  https://example.org/kayak?day=2#prices ", " Opening hours\n and prices ").Value;

        link.Address.Should().Be("https://example.org/kayak?day=2#prices");
        link.Name.Should().Be("Opening hours and prices");
        link.Site.Should().Be("example.org");
        link.AuthorId.Should().Be(_me);
        link.CreatedAt.Should().Be(_now);
    }

    [TestMethod]
    [DataRow(null)]
    [DataRow("  ")]
    public void Create_WithoutName_HasNone(string? name) => Create("https://example.org", name).Value.Name.Should().BeNull();

    [TestMethod]
    [DataRow("https://example.org", "example.org")]
    [DataRow("HTTP://EXAMPLE.org:8080/a", "example.org")]
    [DataRow("https://example.org/@member/video", "example.org")]
    [DataRow("https://192.0.2.1/", "192.0.2.1")]
    [DataRow("https://[2001:db8::1]/", "2001:db8::1")]
    [DataRow("https://exämple.org/", "xn--exmple-cua.org", DisplayName = "a letter that looks like another shows")]
    [DataRow("https://example.org/été", "example.org")]
    public void Site_IsWhereTheAddressLeads(string address, string site) => Create(address).Value.Site.Should().Be(site);

    [TestMethod]
    [DataRow("exemple")]
    [DataRow("example.org")]
    [DataRow("www.example.org/kayak")]
    [DataRow("file:///C:/notes.txt")]
    [DataRow("javascript:alert(1)")]
    [DataRow("mailto:member@example.org")]
    [DataRow("ftp://example.org")]
    [DataRow("//example.org")]
    [DataRow("https:example.org")]
    [DataRow("https:/example.org")]
    [DataRow("https://")]
    [DataRow("https:///example.org")]
    [DataRow("https://example.org:99999")]
    [DataRow(@"https://example.org\@other.example")]
    [DataRow("https://example.org/a page")]
    [DataRow("https://exa mple.org")]
    [DataRow("see https://example.org")]
    [DataRow("https://example.org…", DisplayName = "a shortened address")]
    [DataRow("https://example.org／page", DisplayName = "a full-width slash")]
    [DataRow("https://exam\u200Dple.org", DisplayName = "an invisible character in the site")]
    [DataRow("https://1.2.3.256/")]
    [DataRow("https://1.2.3.4.5/")]
    [DataRow("https://example.123/")]
    [DataRow("https://[fe80::1%25eth0]/")]
    public void Create_NotTheAddressOfAWebPage_IsRefused(string address) =>
        Create(address).ShouldFailWith(TripsErrors.Invalid(TripsErrors.ADDRESS_FIELD, TripsErrors.MALFORMED));

    [TestMethod]
    [DataRow("https://member:secret@example.org")]
    [DataRow("https://member@example.org/")]
    [DataRow("https://example.org@other.example")]
    public void Create_AddressWithAUserOrAPassword_IsRefused(string address) =>
        Create(address).ShouldFailWith(TripsErrors.Invalid(TripsErrors.ADDRESS_FIELD, TripsErrors.HAS_CREDENTIALS));

    [TestMethod]
    [DataRow(null)]
    [DataRow(" ")]
    public void Create_WithoutAddress_IsRefused(string? address) =>
        Create(address).ShouldFailWith(TripsErrors.Invalid(TripsErrors.ADDRESS_FIELD, TripsErrors.REQUIRED));

    [TestMethod]
    public void Create_LongestAddressAndName_AreAcceptedAndNoMore()
    {
        const string start = "https://example.org/";
        var address = start + new string('a', 2000 - start.Length);
        var name = new string('b', 100);

        Create(address, name).IsSuccess.Should().BeTrue();
        Create(address + "a").ShouldFailWith(TripsErrors.Invalid(TripsErrors.ADDRESS_FIELD, TripsErrors.TOO_LONG));
        Create(address, name + "b").ShouldFailWith(TripsErrors.Invalid(TripsErrors.LINK_NAME_FIELD, TripsErrors.TOO_LONG));
    }

    [TestMethod]
    public void Create_AddressTooLongOnceTheBrowserReceivesIt_IsRefused() =>
        Create("https://example.org/" + new string('é', 400))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.ADDRESS_FIELD, TripsErrors.TOO_LONG));

    [TestMethod]
    public void Create_WithoutIdentifier_IsRefused() =>
        WishLink.Create(new WishLinkId(Guid.Empty), _me, _now, "https://example.org", null)
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.ID_FIELD, TripsErrors.REQUIRED));

    [TestMethod]
    public void Correct_KeepsTheAuthorAndTheDate()
    {
        var link = Create("https://example.org/kayak", "Hours").Value;

        var corrected = link.Correct("https://example.org/canoe", "").Value;

        (corrected.Address, corrected.Name).Should().Be(("https://example.org/canoe", null));
        (corrected.Id, corrected.AuthorId, corrected.CreatedAt).Should().Be((link.Id, link.AuthorId, link.CreatedAt));
    }

    [TestMethod]
    public void Correct_WithTheSame_GivesTheSameLink()
    {
        var link = Create("https://example.org/kayak", "Hours").Value;

        link.Correct(" https://example.org/kayak", "Hours ").Value.Should().BeSameAs(link);
    }

    [TestMethod]
    public void Correct_AddressRefused_SaysWhy() =>
        Create("https://example.org").Value.Correct("exemple", "Hours")
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.ADDRESS_FIELD, TripsErrors.MALFORMED));

    [TestMethod]
    public void ToString_ShowsNothingOfTheLink() =>
        Create("https://example.org/secret", "Secret").Value.ToString().Should().NotContainEquivalentOf("secret");

    #endregion Public Methods

    #region Private Methods

    private Result<WishLink> Create(string? address, string? name = null) =>
        WishLink.Create(WishLinkId.New(), _me, _now, address, name);

    #endregion Private Methods
}
