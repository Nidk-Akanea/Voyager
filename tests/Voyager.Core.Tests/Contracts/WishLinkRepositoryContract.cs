using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Contracts;

/// <summary>
/// What <see cref="IWishLinkRepository"/> promises, run on the fake of the core and on PostgreSQL, like
/// <see cref="WishRepositoryContract"/>.
/// </summary>
[TestClass]
public abstract class WishLinkRepositoryContract
{
    private static readonly Instant _now = Instant.FromUtc(2026, 12, 28, 9, 0);

    private readonly UserId _me = UserId.New();

    protected abstract IWishBoardRepository Board { get; }

    protected abstract IWishLinkRepository Links { get; }

    protected abstract IWishRepository Wishes { get; }

    [TestMethod]
    public async Task Change_AddCorrectAndRemove_ReadsBackTheSameEachTime()
    {
        var kayak = await AddAsync(await NewTripAsync());
        var second = Link("https://example.org/prices", minutes: 1);
        var first = Link("https://example.org/kayak", "Opening hours");
        Func<WishLinks, WishLinks>[] changes =
        [
            links => links.Add(second).Value,
            links => links.Add(first).Value,
            links => links.Correct(second.Id, "http://example.org/prix", "Prices").Value,
            links => links.Correct(first.Id, first.Address, name: null).Value,
            links => links.Remove(second.Id).Value,
        ];

        var expected = WishLinks.None;
        foreach (var change in changes)
        {
            expected = change(expected);
            (await Links.ChangeAsync(kayak, links => Result.Success(change(links)), CancellationToken.None))
                .IsSuccess.Should().BeTrue();

            (await LinksOfAsync(kayak)).Should().BeEquivalentTo(expected.All, options => options.WithStrictOrdering());
        }

        expected.All.Should().ContainSingle(link => link.Id == first.Id);
    }

    [TestMethod]
    public async Task Change_Refused_KeepsNothingAndSaysWhy()
    {
        var kayak = await AddAsync(await NewTripAsync());

        var result = await Links.ChangeAsync(
            kayak, _ => Result.Failure<WishLinks>(TripsErrors.TooManyLinks), CancellationToken.None);

        result.ShouldFailWith(TripsErrors.TooManyLinks);
        (await LinksOfAsync(kayak)).Should().BeEmpty();
    }

    [TestMethod]
    public async Task Change_IdentifierOfALinkOfAnotherWish_IsRefusedAndNothingChanges()
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip);
        var sailing = await AddAsync(trip);
        var link = Link("https://example.org/kayak");
        await SaveAsync(kayak, link);

        var stolen = await ChangeAsync(sailing, Link("https://example.org/sailing", id: link.Id));

        stolen.ShouldFailWith(TripsErrors.IdAlreadyUsed);
        (await LinksOfAsync(sailing)).Should().BeEmpty();
        (await LinksOfAsync(kayak)).Should().ContainSingle().Which.Should().BeEquivalentTo(link);
    }

    [TestMethod]
    public async Task Change_WishThatIsGone_IsRefused() =>
        (await ChangeAsync(WishId.New(), Link("https://example.org"))).ShouldFailWith(TripsErrors.WishNotFound);

    [TestMethod]
    public async Task OtherChangesOfTheWish_KeepItsLinks()
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip);
        var lisbon = await AddAsync(trip, WishKind.Place);
        var link = Link("https://example.org/kayak", "Opening hours");
        await SaveAsync(kayak, link);

        await Wishes.AttachAsync(kayak, lisbon, CancellationToken.None);
        await Wishes.UpdateAsync(kayak, new WishDetails("Canoe", null, WishKind.Unclassified), CancellationToken.None);
        await Board.ChangeStatusAsync(kayak, WishStatus.ToWorkOn, confirmed: false, CancellationToken.None);
        await Board.GiveOpinionAsync(kayak, WishOpinion.Restore(_me, WishOpinionLevel.LoveIt, null), CancellationToken.None);

        (await LinksOfAsync(kayak)).Should().ContainSingle().Which.Should().BeEquivalentTo(link);
        (await Wishes.ListByTripAsync(trip, CancellationToken.None))
            .Single(wish => wish.Id == kayak).Links.All.Should().ContainSingle().Which.Should().BeEquivalentTo(link);
    }

    [TestMethod]
    public async Task DeleteWish_ThenAddWithTheSameIdentifier_HasNoLink()
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip);
        await SaveAsync(kayak, Link("https://example.org/kayak"));

        await Wishes.DeleteAsync(kayak, CancellationToken.None);
        await AddAsync(trip, id: kayak);

        (await LinksOfAsync(kayak)).Should().BeEmpty();
    }

    protected abstract Task<TripId> NewTripAsync();

    private async Task<WishId> AddAsync(TripId trip, WishKind kind = WishKind.Activity, WishId? id = null)
    {
        var wish = Wish.Create(id ?? WishId.New(), trip, _me, _now, new WishDetails("Kayak", null, kind)).Value;
        (await Wishes.TryAddAsync(wish, CancellationToken.None)).Should().BeTrue("the wish is made to be kept");
        return wish.Id;
    }

    private Task<Result<Unit>> ChangeAsync(WishId wish, WishLink link) =>
        Links.ChangeAsync(wish, links => links.Add(link), CancellationToken.None);

    private WishLink Link(string address, string? name = null, int minutes = 0, WishLinkId? id = null) =>
        WishLink.Create(id ?? WishLinkId.New(), _me, _now + Duration.FromMinutes(minutes), address, name).Value;

    private async Task<IReadOnlyList<WishLink>> LinksOfAsync(WishId wish) =>
        (await Wishes.FindAsync(wish, CancellationToken.None))?.Links.All
        ?? throw new AssertFailedException("The wish is expected to exist.");

    private async Task SaveAsync(WishId wish, WishLink link) =>
        (await ChangeAsync(wish, link)).IsSuccess.Should().BeTrue();
}
