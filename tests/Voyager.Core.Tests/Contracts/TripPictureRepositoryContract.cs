using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Contracts;

/// <summary>
/// What <see cref="ITripPictureRepository"/> promises, and <see cref="ITripRepository.ChangeAmbienceAsync"/> about the
/// pictures, run on the fake of the core and on PostgreSQL.
/// </summary>
[TestClass]
public abstract class TripPictureRepositoryContract
{
    private static readonly Instant _now = Instant.FromUtc(2027, 1, 1, 9, 0);

    private readonly UserId _me = UserId.New();

    protected abstract IWishImageRepository Images { get; }

    protected abstract ITripPictureRepository Pictures { get; }

    protected abstract ITripRepository Trips { get; }

    protected abstract IWishRepository Wishes { get; }

    [TestMethod]
    public async Task AddAndRemove_ReadBackTheSameEachTime()
    {
        var trip = await NewTripAsync();
        var (secondFiles, firstFiles) = (WebPBuilder.Files(seed: 2), WebPBuilder.Files(seed: 1));
        var (second, first) = (Picture(secondFiles, minutes: 1), Picture(firstFiles));

        await SaveAsync(trip, second, secondFiles);
        await SaveAsync(trip, first, firstFiles);
        (await PicturesOfAsync(trip)).Should().BeEquivalentTo([first, second], options => options.WithStrictOrdering());
        await ShouldHaveFilesAsync(trip, first.Id, firstFiles);
        await ShouldHaveFilesAsync(trip, second.Id, secondFiles);

        (await Pictures.RemoveAsync(trip, second.Id, CancellationToken.None)).IsSuccess.Should().BeTrue();
        (await PicturesOfAsync(trip)).Should().ContainSingle().Which.Should().BeEquivalentTo(first);
        await ShouldHaveNoFileAsync(trip, second.Id);
        await ShouldHaveFilesAsync(trip, first.Id, firstFiles);
        (await Pictures.RemoveAsync(trip, second.Id, CancellationToken.None)).ShouldFailWith(TripsErrors.PictureNotFound);
    }

    [TestMethod]
    public async Task Add_SentAgain_ChangesNothing_AndOtherFilesAreRefused()
    {
        var trip = await NewTripAsync();
        var files = WebPBuilder.Files(seed: 1);
        var picture = Picture(files);
        await SaveAsync(trip, picture, files);

        await SaveAsync(trip, Picture(files, minutes: 5, id: picture.Id), files);
        var others = WebPBuilder.Files(seed: 2);
        (await Pictures.AddAsync(trip, Picture(others, id: picture.Id), others, CancellationToken.None))
            .ShouldFailWith(TripsErrors.IdAlreadyUsed);

        (await PicturesOfAsync(trip)).Should().ContainSingle().Which.Should().BeEquivalentTo(picture);
        await ShouldHaveFilesAsync(trip, picture.Id, files);
    }

    [TestMethod]
    public async Task PictureOfAnotherTrip_IsNeitherReadNorRemovedNorAddedAgainNorChosen()
    {
        var (mine, other) = (await NewTripAsync(), await NewTripAsync());
        var files = WebPBuilder.Files();
        var picture = Picture(files);
        await SaveAsync(other, picture, files);

        await ShouldHaveNoFileAsync(mine, picture.Id);
        (await Pictures.RemoveAsync(mine, picture.Id, CancellationToken.None)).ShouldFailWith(TripsErrors.PictureNotFound);
        (await Pictures.AddAsync(mine, picture, files, CancellationToken.None)).ShouldFailWith(TripsErrors.IdAlreadyUsed);
        (await ChooseAsync(mine, picture.Id)).ShouldFailWith(TripsErrors.PictureNotFound);

        (await PicturesOfAsync(mine)).Should().BeEmpty();
        (await AmbienceOfAsync(mine)).Should().Be(TripAmbience.Default);
        await ShouldHaveFilesAsync(other, picture.Id, files);
    }

    [TestMethod]
    public async Task Add_SixthPicture_IsRefusedAndNothingIsKept()
    {
        var trip = await NewTripAsync();
        var files = WebPBuilder.Files();
        for (var count = 0; count < TripPictures.MAXIMUM_COUNT; count++)
        {
            await SaveAsync(trip, Picture(files), files);
        }

        var sixth = Picture(files);
        (await Pictures.AddAsync(trip, sixth, files, CancellationToken.None)).ShouldFailWith(TripsErrors.TooManyPictures);

        (await PicturesOfAsync(trip)).Should().HaveCount(5);
        await ShouldHaveNoFileAsync(trip, sixth.Id);
    }

    [TestMethod]
    public async Task Add_UnknownTrip_IsRefusedAsTripNotFound()
    {
        var files = WebPBuilder.Files();

        (await Pictures.AddAsync(TripId.New(), Picture(files), files, CancellationToken.None))
            .ShouldFailWith(TripsErrors.TripNotFound);
    }

    [TestMethod]
    public async Task WeighFiles_CountsThePicturesAndTheFilesOfTheWishes_OfThisTripOnly()
    {
        var (trip, other) = (await NewTripAsync(), await NewTripAsync());
        var files = WebPBuilder.Files();
        await SaveAsync(trip, Picture(files), files);
        await SaveAsync(other, Picture(files), files);
        var wish = Wish.Create(WishId.New(), trip, _me, _now, new WishDetails("Kayak", WishKind.Activity)).Value;
        await Wishes.TryAddAsync(wish, CancellationToken.None);
        var image = WishImage.Create(WishImageId.New(), _me, _now, files).Value;
        await Images.AddAsync(wish.Id, image, files, CancellationToken.None);

        (await Pictures.WeighFilesAsync(trip, CancellationToken.None)).UsedBytes.Should().Be(2L * files.ByteCount);
        (await Pictures.WeighFilesAsync(TripId.New(), CancellationToken.None)).UsedBytes.Should().Be(0);
    }

    [TestMethod]
    public async Task ChosenPicture_IsBehindTheTrip_UntilItIsRemoved_ThenTheSeaAsVisible()
    {
        var trip = await NewTripAsync();
        var files = WebPBuilder.Files();
        var (chosen, other) = (Picture(files), Picture(files));
        await SaveAsync(trip, chosen, files);
        await SaveAsync(trip, other, files);

        (await ChooseAsync(trip, chosen.Id, presence: 35)).IsSuccess.Should().BeTrue();
        (await AmbienceOfAsync(trip)).Should().Be(TripAmbience.Restore(Backdrop.Sea, chosen.Id, 35));

        await Pictures.RemoveAsync(trip, other.Id, CancellationToken.None);
        (await AmbienceOfAsync(trip)).Picture.Should().Be(chosen.Id);

        await Pictures.RemoveAsync(trip, chosen.Id, CancellationToken.None);
        (await AmbienceOfAsync(trip)).Should().Be(TripAmbience.Restore(Backdrop.Sea, null, 35));
        (await ChooseAsync(trip, chosen.Id)).ShouldFailWith(TripsErrors.PictureNotFound);
    }

    [TestMethod]
    public async Task BackToTheCollection_KeepsThePicture()
    {
        var trip = await NewTripAsync();
        var files = WebPBuilder.Files();
        var picture = Picture(files);
        await SaveAsync(trip, picture, files);
        await ChooseAsync(trip, picture.Id);

        var city = TripAmbience.Create(Backdrop.City, 80).Value;
        (await Trips.ChangeAmbienceAsync(trip, city, CancellationToken.None)).IsSuccess.Should().BeTrue();

        (await AmbienceOfAsync(trip)).Should().Be(city);
        await ShouldHaveFilesAsync(trip, picture.Id, files);
    }

    [TestMethod]
    public async Task DeleteTrip_DeletesItsPictures_EvenTheOneBehindIt()
    {
        var trip = await NewTripAsync();
        var files = WebPBuilder.Files();
        var picture = Picture(files);
        await SaveAsync(trip, picture, files);
        await ChooseAsync(trip, picture.Id);

        await Trips.DeleteAsync(trip, CancellationToken.None);

        (await PicturesOfAsync(trip)).Should().BeEmpty();
        await ShouldHaveNoFileAsync(trip, picture.Id);
    }

    protected abstract Task<TripId> NewTripAsync();

    private async Task<TripAmbience> AmbienceOfAsync(TripId trip) =>
        (await Trips.FindAsync(trip, CancellationToken.None))!.Ambience;

    private Task<Result<Unit>> ChooseAsync(TripId trip, TripPictureId picture, int presence = 60) =>
        Trips.ChangeAmbienceAsync(trip, TripAmbience.Create(picture, presence).Value, CancellationToken.None);

    private TripPicture Picture(ImageFiles files, int minutes = 0, TripPictureId? id = null) =>
        TripPicture.Create(id ?? TripPictureId.New(), _me, _now + Duration.FromMinutes(minutes), files).Value;

    private async Task<IReadOnlyList<TripPicture>> PicturesOfAsync(TripId trip) =>
        (await Pictures.ListAsync(trip, CancellationToken.None)).All;

    private async Task SaveAsync(TripId trip, TripPicture picture, ImageFiles files) =>
        (await Pictures.AddAsync(trip, picture, files, CancellationToken.None)).IsSuccess.Should().BeTrue();

    private async Task ShouldHaveFilesAsync(TripId trip, TripPictureId picture, ImageFiles files)
    {
        var full = await Pictures.ReadAsync(trip, picture, ImageSize.Full, CancellationToken.None);
        var thumbnail = await Pictures.ReadAsync(trip, picture, ImageSize.Thumbnail, CancellationToken.None);
        full!.Value.ToArray().Should().Equal(files.Full.Content.ToArray());
        thumbnail!.Value.ToArray().Should().Equal(files.Thumbnail.Content.ToArray());
    }

    private async Task ShouldHaveNoFileAsync(TripId trip, TripPictureId picture) =>
        (await Pictures.ReadAsync(trip, picture, ImageSize.Full, CancellationToken.None)).Should().BeNull();
}
