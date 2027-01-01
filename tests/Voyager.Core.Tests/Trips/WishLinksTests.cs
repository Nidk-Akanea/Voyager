using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class WishLinksTests
{
    #region Fields

    private static readonly Instant _now = Instant.FromUtc(2026, 12, 28, 9, 0);

    private readonly UserId _me = UserId.New();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public void All_IsInTheOrderTheLinksWereAdded()
    {
        var last = Link("https://example.org/3", minutes: 2);
        var first = Link("https://example.org/1");

        new WishLinks([last, first]).All.Should().Equal(first, last);
    }

    [TestMethod]
    public void Add_TenLinks_AreAcceptedAndNoMore()
    {
        var links = Enumerable.Range(0, 10).Aggregate(
            WishLinks.None, (present, index) => present.Add(Link($"https://example.org/{index}", index)).Value);

        links.Add(Link("https://example.org/10", minutes: 10)).ShouldFailWith(TripsErrors.TooManyLinks);
        links.Add(links.All[3]).Value.Should().BeSameAs(links, "a link sent again is recognized, even when there is no room");
    }

    [TestMethod]
    public void Add_SentAgainAfterACorrection_IsRefused()
    {
        var link = Link("https://example.org/kayak");
        var links = WishLinks.None.Add(link).Value.Correct(link.Id, "https://example.org/canoe", null).Value;

        links.Add(link).ShouldFailWith(TripsErrors.IdAlreadyUsed);
    }

    [TestMethod]
    public void Correct_ChangesOnlyThatLink()
    {
        var kayak = Link("https://example.org/kayak");
        var prices = Link("https://example.org/prices", minutes: 1);

        var links = new WishLinks([kayak, prices]).Correct(kayak.Id, "https://example.org/canoe", "Canoe").Value;

        links.All.Select(link => link.Address).Should().Equal("https://example.org/canoe", "https://example.org/prices");
        links.All[1].Should().BeSameAs(prices);
    }

    [TestMethod]
    public void Correct_NothingNew_GivesTheSameLinks()
    {
        var link = Link("https://example.org/kayak");
        var links = new WishLinks([link]);

        links.Correct(link.Id, link.Address, null).Value.Should().BeSameAs(links);
    }

    [TestMethod]
    public void CorrectAndRemove_LinkRemovedMeanwhile_AreRefused()
    {
        var link = Link("https://example.org/kayak");
        var links = new WishLinks([link]).Remove(link.Id).Value;

        links.All.Should().BeEmpty();
        links.Correct(link.Id, "https://example.org/canoe", null).ShouldFailWith(TripsErrors.LinkNotFound);
        links.Remove(link.Id).ShouldFailWith(TripsErrors.LinkNotFound);
    }

    [TestMethod]
    public void Remove_LinkCorrectedMeanwhile_IsRefusedUnlessTheMemberDidNotSayWhatTheyRead()
    {
        var link = Link("https://example.org/kayak");
        var links = new WishLinks([link]).Correct(link.Id, "https://example.org/canoe", null).Value;

        links.Remove(link.Id, link.Says).ShouldFailWith(TripsErrors.LinkChanged);
        links.Remove(link.Id, links.All[0].Says).Value.All.Should().BeEmpty();
        links.Remove(link.Id).Value.All.Should().BeEmpty();
    }

    #endregion Public Methods

    #region Private Methods

    private WishLink Link(string address, int minutes = 0) =>
        WishLink.Create(WishLinkId.New(), _me, _now + Duration.FromMinutes(minutes), address, name: null).Value;

    #endregion Private Methods
}
