using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

/// <summary>
/// The use cases of the links of a wish, together: each one checks the access, then runs a rule tested on
/// <see cref="WishLinks"/>.
/// </summary>
[TestClass]
public sealed class WishLinkUseCasesTests
{
    #region Fields

    private const string ADDRESS = "https://example.org/kayak";

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task WholeLifeOfALink_BetweenTwoMembers()
    {
        var kayak = AddKayak();
        var id = WishLinkId.New();

        (await AddAsync(_world.Me, kayak.Id, id, ADDRESS, "Hours")).IsSuccess.Should().BeTrue();
        (await CorrectAsync(_world.MemberB, kayak.Id, id, ADDRESS, "Hours and prices")).IsSuccess.Should().BeTrue();

        var link = LinksOf(kayak).Should().ContainSingle().Subject;
        (link.Address, link.Name).Should().Be((ADDRESS, "Hours and prices"));
        link.AuthorId.Should().Be(_world.Me, "a correction does not change who added it");
        link.CreatedAt.Should().Be(_world.Clock.GetCurrentInstant());

        (await RemoveAsync(_world.MemberB, kayak.Id, id)).IsSuccess.Should().BeTrue();
        LinksOf(kayak).Should().BeEmpty();
    }

    [TestMethod]
    [DataRow(WishStatus.New)]
    [DataRow(WishStatus.ToWorkOn)]
    [DataRow(WishStatus.Selected)]
    [DataRow(WishStatus.Rejected)]
    public async Task EveryChange_WhateverTheStatusOfAnUnclassifiedWish_IsAccepted(WishStatus status)
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak", status: status);

        foreach (var change in EveryChange(_world.Me, kayak.Id))
        {
            (await change()).IsSuccess.Should().BeTrue();
        }
    }

    [TestMethod]
    public async Task AddAsync_AnotherMemberAddsOneMeanwhile_KeepsBoth()
    {
        var kayak = AddKayak();
        _world.Wishes.BeforeNextChange = () => AddAsync(_world.MemberB, kayak.Id, WishLinkId.New(), "https://example.org/b");

        (await AddAsync(_world.Me, kayak.Id, WishLinkId.New(), ADDRESS)).IsSuccess.Should().BeTrue();

        LinksOf(kayak).Should().HaveCount(2);
    }

    [TestMethod]
    public async Task CorrectAsync_RemovedByAnotherMemberMeanwhile_IsRefused()
    {
        var kayak = AddKayak();
        var id = WishLinkId.New();
        await AddAsync(_world.Me, kayak.Id, id, ADDRESS);
        _world.Wishes.BeforeNextChange = () => RemoveAsync(_world.MemberB, kayak.Id, id);

        (await CorrectAsync(_world.Me, kayak.Id, id, ADDRESS, "Hours")).ShouldFailWith(TripsErrors.LinkNotFound);
    }

    [TestMethod]
    public async Task EveryChange_MemberOfAnotherGroup_ReceivesWishNotFoundWhateverTheRequest()
    {
        var kayak = AddKayak();

        foreach (var change in EveryChange(_world.MemberC, kayak.Id))
        {
            (await change()).ShouldFailWith(TripsErrors.WishNotFound);
        }

        (await AddAsync(_world.MemberC, kayak.Id, WishLinkId.New(), address: null)).ShouldFailWith(TripsErrors.WishNotFound);
        LinksOf(kayak).Should().BeEmpty();
    }

    [TestMethod]
    public async Task AddAsync_AddressRefused_SaysWhyAndKeepsNothing()
    {
        var kayak = AddKayak();

        (await AddAsync(_world.Me, kayak.Id, WishLinkId.New(), "exemple"))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.ADDRESS_FIELD, TripsErrors.MALFORMED));

        LinksOf(kayak).Should().BeEmpty();
    }

    [TestMethod]
    public void Commands_WrittenAsText_ShowNothingOfWhatWasTyped()
    {
        object[] commands =
        [
            new AddWishLink.Command(_world.Me, WishId.New(), WishLinkId.New(), "https://secret.example", "Secret"),
            new CorrectWishLink.Command(_world.Me, WishId.New(), WishLinkId.New(), "https://secret.example", "Secret"),
        ];

        commands.Should().OnlyContain(command => !command.ToString()!.Contains("secret", StringComparison.OrdinalIgnoreCase));
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Unit>> AddAsync(UserId caller, WishId wish, WishLinkId id, string? address, string? name = null) =>
        new AddWishLink(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups, _world.Clock)
            .ExecuteAsync(new(caller, wish, id, address, name), CancellationToken.None);

    private Wish AddKayak() => _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");

    private Task<Result<Unit>> CorrectAsync(UserId caller, WishId wish, WishLinkId link, string? address, string? name) =>
        new CorrectWishLink(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, link, address, name), CancellationToken.None);

    private IReadOnlyList<Func<Task<Result<Unit>>>> EveryChange(UserId caller, WishId wish)
    {
        var link = WishLinkId.New();
        return
        [
            () => AddAsync(caller, wish, link, ADDRESS),
            () => CorrectAsync(caller, wish, link, ADDRESS, "Hours"),
            () => RemoveAsync(caller, wish, link),
        ];
    }

    private IReadOnlyList<WishLink> LinksOf(Wish wish) => _world.Wishes.Find(wish.Id)!.Links.All;

    private Task<Result<Unit>> RemoveAsync(UserId caller, WishId wish, WishLinkId link) =>
        new RemoveWishLink(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, link), CancellationToken.None);

    #endregion Private Methods
}
