using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Contracts;

/// <summary>
/// What <see cref="IWishImageRepository"/> promises, run on the fake of the core and on PostgreSQL, like
/// <see cref="WishRepositoryContract"/>.
/// </summary>
[TestClass]
public abstract class WishImageRepositoryContract
{
    private static readonly Instant _now = Instant.FromUtc(2026, 12, 29, 9, 0);

    private readonly UserId _me = UserId.New();

    protected abstract IWishBoardRepository Board { get; }

    protected abstract IWishImageRepository Images { get; }

    protected abstract IWishRepository Wishes { get; }

    [TestMethod]
    public async Task AddDescribeAndRemove_ReadBackTheSameEachTime()
    {
        var kayak = await AddWishAsync(await NewTripAsync());
        var (secondFiles, firstFiles) = (WebPBuilder.Files(seed: 2), WebPBuilder.Files(seed: 1));
        var (second, first) = (Image(secondFiles, minutes: 1), Image(firstFiles));

        await SaveAsync(kayak, second, secondFiles);
        await SaveAsync(kayak, first, firstFiles);
        (await ImagesOfAsync(kayak)).Should().BeEquivalentTo([first, second], options => options.WithStrictOrdering());
        await ShouldHaveFilesAsync(kayak, first.Id, firstFiles);
        await ShouldHaveFilesAsync(kayak, second.Id, secondFiles);

        await ChangeAsync(kayak, images => images.Describe(first.Id, "The beach"));
        (await ImagesOfAsync(kayak)).Select(image => image.Caption).Should().Equal("The beach", null);
        await ChangeAsync(kayak, images => images.Describe(first.Id, null));

        await ChangeAsync(kayak, images => images.Remove(second.Id));
        (await ImagesOfAsync(kayak)).Should().ContainSingle().Which.Should().BeEquivalentTo(first);
        await ShouldHaveNoFileAsync(kayak, second.Id);
        await ShouldHaveFilesAsync(kayak, first.Id, firstFiles);
    }

    [TestMethod]
    public async Task Add_SentAgain_ChangesNothing_AndOtherFilesAreRefused()
    {
        var kayak = await AddWishAsync(await NewTripAsync());
        var files = WebPBuilder.Files(seed: 1);
        var image = Image(files);
        await SaveAsync(kayak, image, files);

        await SaveAsync(kayak, Image(files, minutes: 5, id: image.Id), files);
        var others = WebPBuilder.Files(seed: 2);
        (await Images.AddAsync(kayak, Image(others, id: image.Id), others, CancellationToken.None))
            .ShouldFailWith(TripsErrors.IdAlreadyUsed);

        (await ImagesOfAsync(kayak)).Should().ContainSingle().Which.Should().BeEquivalentTo(image);
        await ShouldHaveFilesAsync(kayak, image.Id, files);
    }

    [TestMethod]
    public async Task Add_IdentifierOfAnImageOfAnotherWish_IsRefusedAndNothingChanges()
    {
        var trip = await NewTripAsync();
        var kayak = await AddWishAsync(trip);
        var sailing = await AddWishAsync(trip);
        var files = WebPBuilder.Files();
        var image = Image(files);
        await SaveAsync(kayak, image, files);

        (await Images.AddAsync(sailing, image, files, CancellationToken.None)).ShouldFailWith(TripsErrors.IdAlreadyUsed);

        (await ImagesOfAsync(sailing)).Should().BeEmpty();
        await ShouldHaveNoFileAsync(sailing, image.Id);
        await ShouldHaveFilesAsync(kayak, image.Id, files);
    }

    [TestMethod]
    public async Task Add_EleventhImage_IsRefusedAndNothingIsKept()
    {
        var kayak = await AddWishAsync(await NewTripAsync());
        var files = WebPBuilder.Files();
        for (var count = 0; count < WishImages.MAXIMUM_COUNT; count++)
        {
            await SaveAsync(kayak, Image(files), files);
        }

        var eleventh = Image(files);
        (await Images.AddAsync(kayak, eleventh, files, CancellationToken.None)).ShouldFailWith(TripsErrors.TooManyImages);

        (await ImagesOfAsync(kayak)).Should().HaveCount(WishImages.MAXIMUM_COUNT);
        await ShouldHaveNoFileAsync(kayak, eleventh.Id);
    }

    [TestMethod]
    public async Task EveryChange_WishThatIsGone_IsRefused()
    {
        var files = WebPBuilder.Files();

        (await Images.AddAsync(WishId.New(), Image(files), files, CancellationToken.None))
            .ShouldFailWith(TripsErrors.WishNotFound);
        (await Images.ChangeAsync(WishId.New(), Result.Success, CancellationToken.None))
            .ShouldFailWith(TripsErrors.WishNotFound);
    }

    [TestMethod]
    public async Task Change_Refused_KeepsEverythingAndSaysWhy()
    {
        var kayak = await AddWishAsync(await NewTripAsync());
        var files = WebPBuilder.Files();
        var image = Image(files);
        await SaveAsync(kayak, image, files);

        (await Images.ChangeAsync(kayak, images => images.Remove(WishImageId.New()), CancellationToken.None))
            .ShouldFailWith(TripsErrors.ImageNotFound);

        await ShouldHaveFilesAsync(kayak, image.Id, files);
    }

    [TestMethod]
    public async Task OtherChangesOfTheWish_KeepItsImages()
    {
        var trip = await NewTripAsync();
        var kayak = await AddWishAsync(trip);
        var files = WebPBuilder.Files();
        var image = Image(files);
        await SaveAsync(kayak, image, files);

        await Wishes.UpdateAsync(kayak, new WishDetails("Canoe", WishKind.Unclassified), CancellationToken.None);
        await Board.ChangeStatusAsync(kayak, WishStatus.ToWorkOn, confirmed: false, CancellationToken.None);
        await Board.GiveOpinionAsync(kayak, WishOpinion.Restore(_me, WishOpinionLevel.LoveIt, null), CancellationToken.None);

        (await Wishes.ListByTripAsync(trip, CancellationToken.None))
            .Should().ContainSingle().Which.Images.All.Should().ContainSingle().Which.Should().BeEquivalentTo(image);
        await ShouldHaveFilesAsync(kayak, image.Id, files);
    }

    [TestMethod]
    public async Task DeleteWish_DeletesItsImagesAndTheirFiles()
    {
        var trip = await NewTripAsync();
        var kayak = await AddWishAsync(trip);
        var files = WebPBuilder.Files();
        var image = Image(files);
        await SaveAsync(kayak, image, files);

        await Wishes.DeleteAsync(kayak, CancellationToken.None);
        await AddWishAsync(trip, kayak);

        (await ImagesOfAsync(kayak)).Should().BeEmpty();
        await ShouldHaveNoFileAsync(kayak, image.Id);
        await SaveAsync(kayak, image, files);
    }

    protected abstract Task<TripId> NewTripAsync();

    private async Task<WishId> AddWishAsync(TripId trip, WishId? id = null)
    {
        var wish = Wish.Create(id ?? WishId.New(), trip, _me, _now, new WishDetails("Kayak", WishKind.Activity)).Value;
        (await Wishes.TryAddAsync(wish, CancellationToken.None)).Should().BeTrue("the wish is made to be kept");
        return wish.Id;
    }

    private async Task ChangeAsync(WishId wish, Func<WishImages, Result<WishImages>> change) =>
        (await Images.ChangeAsync(wish, change, CancellationToken.None)).IsSuccess.Should().BeTrue();

    private WishImage Image(WishImageFiles files, int minutes = 0, WishImageId? id = null) =>
        WishImage.Create(id ?? WishImageId.New(), _me, _now + Duration.FromMinutes(minutes), files).Value;

    private async Task<IReadOnlyList<WishImage>> ImagesOfAsync(WishId wish) =>
        (await Wishes.FindAsync(wish, CancellationToken.None))?.Images.All
        ?? throw new AssertFailedException("The wish is expected to exist.");

    private async Task SaveAsync(WishId wish, WishImage image, WishImageFiles files) =>
        (await Images.AddAsync(wish, image, files, CancellationToken.None)).IsSuccess.Should().BeTrue();

    private async Task ShouldHaveFilesAsync(WishId wish, WishImageId image, WishImageFiles files)
    {
        var full = await Images.ReadAsync(wish, image, WishImageSize.Full, CancellationToken.None);
        var thumbnail = await Images.ReadAsync(wish, image, WishImageSize.Thumbnail, CancellationToken.None);
        full!.Value.ToArray().Should().Equal(files.Full.Content.ToArray());
        thumbnail!.Value.ToArray().Should().Equal(files.Thumbnail.Content.ToArray());
    }

    private async Task ShouldHaveNoFileAsync(WishId wish, WishImageId image) =>
        (await Images.ReadAsync(wish, image, WishImageSize.Full, CancellationToken.None)).Should().BeNull();
}
