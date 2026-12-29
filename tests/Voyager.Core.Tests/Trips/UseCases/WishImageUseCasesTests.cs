using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

/// <summary>
/// The use cases of the images of a wish, together: each one checks the access, then runs a rule tested on
/// <see cref="WishImages"/>.
/// </summary>
[TestClass]
public sealed class WishImageUseCasesTests
{
    #region Fields

    private static readonly byte[] _image = WebPBuilder.Image();
    private static readonly byte[] _thumbnail = WebPBuilder.Image(32, 24);

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task WholeLifeOfAnImage_BetweenTwoMembers()
    {
        var kayak = AddKayak();
        var id = WishImageId.New();

        (await AddAsync(_world.Me, kayak.Id, id)).IsSuccess.Should().BeTrue();
        (await CaptionAsync(_world.MemberB, kayak.Id, id, "The beach")).IsSuccess.Should().BeTrue();

        var image = ImagesOf(kayak).Should().ContainSingle().Subject;
        (image.Caption, image.Width, image.Height).Should().Be(("The beach", 640, 480));
        image.AuthorId.Should().Be(_world.Me, "a caption does not change who added it");
        image.CreatedAt.Should().Be(_world.Clock.GetCurrentInstant());
        (await GetAsync(_world.MemberB, kayak.Id, id)).Value.ToArray().Should().Equal(_image);
        (await GetAsync(_world.MemberB, kayak.Id, id, WishImageSize.Thumbnail)).Value.ToArray().Should().Equal(_thumbnail);

        (await RemoveAsync(_world.MemberB, kayak.Id, id)).IsSuccess.Should().BeTrue();
        ImagesOf(kayak).Should().BeEmpty();
        (await GetAsync(_world.Me, kayak.Id, id)).ShouldFailWith(TripsErrors.ImageNotFound);
    }

    [TestMethod]
    [DataRow(WishStatus.New)]
    [DataRow(WishStatus.ToWorkOn)]
    [DataRow(WishStatus.Selected)]
    [DataRow(WishStatus.Rejected)]
    public async Task EveryCall_WhateverTheStatusOfAnUnclassifiedWish_IsAccepted(WishStatus status)
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak", status: status);

        foreach (var call in EveryCall(_world.Me, kayak.Id))
        {
            (await call()).Should().BeNull();
        }
    }

    [TestMethod]
    public async Task AddAsync_AnotherMemberAddsOneMeanwhile_KeepsBoth()
    {
        var kayak = AddKayak();
        _world.Wishes.BeforeNextChange = () => AddAsync(_world.MemberB, kayak.Id, WishImageId.New());

        (await AddAsync(_world.Me, kayak.Id, WishImageId.New())).IsSuccess.Should().BeTrue();

        ImagesOf(kayak).Should().HaveCount(2);
    }

    [TestMethod]
    public async Task AddAsync_WishDeletedMeanwhile_IsRefused()
    {
        var kayak = AddKayak();
        _world.Wishes.BeforeNextChange = () => _world.Wishes.DeleteAsync(kayak.Id, CancellationToken.None);

        (await AddAsync(_world.Me, kayak.Id, WishImageId.New())).ShouldFailWith(TripsErrors.WishNotFound);
    }

    [TestMethod]
    public async Task CaptionAsync_RemovedByAnotherMemberMeanwhile_IsRefused()
    {
        var kayak = AddKayak();
        var id = WishImageId.New();
        await AddAsync(_world.Me, kayak.Id, id);
        _world.Wishes.BeforeNextChange = () => RemoveAsync(_world.MemberB, kayak.Id, id);

        (await CaptionAsync(_world.Me, kayak.Id, id, "The beach")).ShouldFailWith(TripsErrors.ImageNotFound);
    }

    [TestMethod]
    public async Task EveryCall_MemberOfAnotherGroup_ReceivesWishNotFoundWhateverTheRequest()
    {
        var kayak = AddKayak();
        var id = WishImageId.New();
        await AddAsync(_world.Me, kayak.Id, id);

        foreach (var call in EveryCall(_world.MemberC, kayak.Id, id))
        {
            (await call()).Should().Be(TripsErrors.WishNotFound);
        }

        (await AddAsync(_world.MemberC, kayak.Id, WishImageId.New(), [])).ShouldFailWith(TripsErrors.WishNotFound);
        ImagesOf(kayak).Should().ContainSingle();
    }

    [TestMethod]
    public async Task AddAsync_FileRefused_SaysWhyAndKeepsNothing()
    {
        var kayak = AddKayak();

        (await AddAsync(_world.Me, kayak.Id, WishImageId.New(), "a text named beach.jpg"u8.ToArray()))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.IMAGE_FIELD, TripsErrors.NOT_AN_IMAGE));

        ImagesOf(kayak).Should().BeEmpty();
    }

    [TestMethod]
    public async Task GetAsync_ImageOfAnotherWish_IsNotFound()
    {
        var (kayak, sailing) = (AddKayak(), AddKayak());
        var id = WishImageId.New();
        await AddAsync(_world.Me, kayak.Id, id);

        (await GetAsync(_world.Me, sailing.Id, id)).ShouldFailWith(TripsErrors.ImageNotFound);
    }

    [TestMethod]
    public void Command_WrittenAsText_ShowsNothingOfWhatWasTyped() =>
        new CaptionWishImage.Command(_world.Me, WishId.New(), WishImageId.New(), "Secret").ToString()
            .Should().NotContain("Secret");

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Unit>> AddAsync(UserId caller, WishId wish, WishImageId id, byte[]? image = null) =>
        new AddWishImage(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups, _world.Clock)
            .ExecuteAsync(new(caller, wish, id, image ?? _image, _thumbnail), CancellationToken.None);

    private Wish AddKayak() => _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");

    private Task<Result<Unit>> CaptionAsync(UserId caller, WishId wish, WishImageId image, string? caption) =>
        new CaptionWishImage(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, image, caption), CancellationToken.None);

    // Each gives why it is refused, or null.
    private IReadOnlyList<Func<Task<Error?>>> EveryCall(UserId caller, WishId wish, WishImageId? known = null)
    {
        var image = known ?? WishImageId.New();
        return
        [
            async () => ErrorOf(await AddAsync(caller, wish, image)),
            async () => ErrorOf(await CaptionAsync(caller, wish, image, "The beach")),
            async () => ErrorOf(await GetAsync(caller, wish, image)),
            async () => ErrorOf(await RemoveAsync(caller, wish, image)),
        ];

        static Error? ErrorOf<T>(Result<T> result) => result.IsFailure ? result.Error : null;
    }

    private Task<Result<ReadOnlyMemory<byte>>> GetAsync(
        UserId caller,
        WishId wish,
        WishImageId image,
        WishImageSize size = WishImageSize.Full) =>
        new GetWishImage(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, image, size), CancellationToken.None);

    private IReadOnlyList<WishImage> ImagesOf(Wish wish) => _world.Wishes.Find(wish.Id)!.Images.All;

    private Task<Result<Unit>> RemoveAsync(UserId caller, WishId wish, WishImageId image) =>
        new RemoveWishImage(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, image), CancellationToken.None);

    #endregion Private Methods
}
