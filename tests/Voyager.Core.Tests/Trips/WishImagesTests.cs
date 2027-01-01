using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

/// <summary>The rules of the images of a wish: their files, their captions, and how many a wish and a trip take.</summary>
[TestClass]
public sealed class WishImagesTests
{
    #region Fields

    private static readonly TripFileVolume _emptyTrip = new(0);
    private static readonly Instant _now = Instant.FromUtc(2026, 12, 29, 9, 0);

    private readonly UserId _me = UserId.New();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public void Files_LargestAllowed_AreAccepted()
    {
        var full = WebPBuilder.Image(2048, 2048, bytes: PreparedImage.MAXIMUM_BYTES - 20);
        var thumbnail = WebPBuilder.Image(320, 320, bytes: PreparedImage.MAXIMUM_THUMBNAIL_BYTES - 20);
        full.Should().HaveCount(PreparedImage.MAXIMUM_BYTES);

        var files = ImageFiles.Read(full, thumbnail).Value;

        files.ByteCount.Should().Be(full.Length + thumbnail.Length);
        (files.Full.Width, files.Thumbnail.Height).Should().Be((2048, 320));
    }

    [TestMethod]
    public void Files_Refused_SayWhichOneAndWhy()
    {
        var image = WebPBuilder.Image();
        var thumbnail = WebPBuilder.Image(32, 24);
        var located = WebPBuilder.File(WebPBuilder.Header(0x08), WebPBuilder.Drawing(), ("EXIF", [1, 2]));
        (byte[] Full, byte[] Thumbnail, string Code)[] refused =
        [
            ([], thumbnail, "image-not-an-image"),
            (new byte[PreparedImage.MAXIMUM_BYTES + 1], thumbnail, "image-too-large"),
            (WebPBuilder.Image(2049, 10), thumbnail, "image-out-of-range"),
            (WebPBuilder.Image(10, 2049), thumbnail, "image-out-of-range"),
            (located, thumbnail, "image-has-hidden-data"),
            (image, [], "thumbnail-not-an-image"),
            (image, new byte[PreparedImage.MAXIMUM_THUMBNAIL_BYTES + 1], "thumbnail-too-large"),
            (image, WebPBuilder.Image(321, 10), "thumbnail-out-of-range"),
            (image, located, "thumbnail-has-hidden-data"),
        ];

        foreach (var (full, small, code) in refused)
        {
            ImageFiles.Read(full, small).Error.Code.Should().Be(code);
        }
    }

    [TestMethod]
    public void Create_KeepsWhatIsKnownOfTheFiles()
    {
        var files = WebPBuilder.Files();

        var image = WishImage.Create(WishImageId.New(), _me, _now + Duration.FromNanoseconds(100), files).Value;

        (image.Width, image.Height, image.ByteCount, image.Caption).Should().Be((640, 480, files.ByteCount, null));
        image.CreatedAt.Should().Be(_now, "the storage keeps microseconds");
        WishImage.Create(new WishImageId(Guid.Empty), _me, _now, files)
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.ID_FIELD, TripsErrors.REQUIRED));
    }

    [TestMethod]
    public void Fingerprint_ChangesWithEitherFile()
    {
        byte[] first = WebPBuilder.Image(seed: 1), second = WebPBuilder.Image(seed: 2);
        byte[] small = WebPBuilder.Image(32, 24, 1), otherSmall = WebPBuilder.Image(32, 24, 2);

        string[] fingerprints =
        [
            FingerprintOf(first, small), FingerprintOf(second, small), FingerprintOf(first, otherSmall),
        ];

        fingerprints.Should().OnlyHaveUniqueItems();
        FingerprintOf([.. first], [.. small]).Should().Be(fingerprints[0]);
    }

    [TestMethod]
    public void Add_InAnyOrder_IsKeptInTheOrderOfTheAdditions()
    {
        var (second, first) = (Image(minutes: 1), Image());

        var images = WishImages.None.Add(second, _emptyTrip).Value.Add(first, _emptyTrip).Value;

        images.All.Should().Equal(first, second);
    }

    [TestMethod]
    public void Add_SentAgain_ChangesNothing_EvenDescribedSinceAndWithoutAnyRoom()
    {
        var image = Image(seed: 1);
        var images = WishImages.None.Add(image, _emptyTrip).Value.Describe(image.Id, "The beach").Value;
        var full = new TripFileVolume(TripFileVolume.MAXIMUM_BYTES);

        images.Add(image, full).Value.Should().BeSameAs(images);

        var other = WishImage.Create(image.Id, _me, _now, WebPBuilder.Files(seed: 2)).Value;
        var ofSomeoneElse = WishImage.Create(image.Id, UserId.New(), _now, WebPBuilder.Files(seed: 1)).Value;
        images.Add(other, _emptyTrip).ShouldFailWith(TripsErrors.IdAlreadyUsed);
        images.Add(ofSomeoneElse, _emptyTrip).ShouldFailWith(TripsErrors.IdAlreadyUsed);
    }

    [TestMethod]
    public void Add_EleventhImage_IsRefused()
    {
        var images = new WishImages(Enumerable.Range(0, WishImages.MAXIMUM_COUNT - 1).Select(_ => Image()));

        var ten = images.Add(Image(), _emptyTrip).Value;

        ten.Add(Image(), _emptyTrip).ShouldFailWith(TripsErrors.TooManyImages);
    }

    [TestMethod]
    public void Add_UpToTheLastByteOfTheTrip_IsAccepted()
    {
        var image = Image();
        var room = new TripFileVolume(TripFileVolume.MAXIMUM_BYTES - image.ByteCount);

        WishImages.None.Add(image, room).IsSuccess.Should().BeTrue();
        WishImages.None.Add(image, new TripFileVolume(room.UsedBytes + 1)).ShouldFailWith(TripsErrors.NoRoomLeft);
    }

    [TestMethod]
    public void Describe_CleansReplacesAndClearsTheCaption()
    {
        var image = Image();
        var images = WishImages.None.Add(image, _emptyTrip).Value;

        var described = images.Describe(image.Id, "  La plage à marée\u0000 basse ").Value;

        var after = described.All.Should().ContainSingle().Subject;
        after.Caption.Should().Be("La plage à marée basse");
        after.IsTheSameAdditionAs(image).Should().BeTrue("only the caption changed");
        described.Describe(image.Id, "La plage à marée basse").Value.Should().BeSameAs(described);
        described.Describe(image.Id, " ").Value.All[0].Caption.Should().BeNull();
        images.Describe(image.Id, new string('a', 101))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.CAPTION_FIELD, TripsErrors.TOO_LONG));
    }

    [TestMethod]
    public void DescribeAndRemove_ImageThatIsGone_AreRefused()
    {
        var image = Image();
        var images = WishImages.None.Add(image, _emptyTrip).Value.Remove(image.Id).Value;

        images.All.Should().BeEmpty();
        images.Describe(image.Id, "The beach").ShouldFailWith(TripsErrors.ImageNotFound);
        images.Remove(image.Id).ShouldFailWith(TripsErrors.ImageNotFound);
    }

    [TestMethod]
    public void Remove_ImageDescribedMeanwhile_IsRefusedUnlessTheMemberDidNotSayWhatTheyRead()
    {
        var image = Image();
        var images = WishImages.None.Add(image, _emptyTrip).Value.Describe(image.Id, "The harbour").Value;

        images.Remove(image.Id, new(image.Caption)).ShouldFailWith(TripsErrors.CaptionChanged);
        images.Remove(image.Id, new("The harbour")).Value.All.Should().BeEmpty();
        images.Remove(image.Id).Value.All.Should().BeEmpty();
    }

    [TestMethod]
    public void Volume_CountsTheImagesOfEveryWishAndWarnsFrom400MiB()
    {
        var world = new TripsWorld();
        var trip = world.AddTripOfMyGroup();
        var image = Image();
        var extras = WishExtras.None with { Images = new WishImages([image, Image()]) };
        world.AddWish(trip, "Kayak", extras: extras);
        world.AddWish(trip, "Sailing", status: WishStatus.Rejected, extras: extras);
        world.AddWish(trip, "Nothing");

        TripFileVolume.Of(world.Wishes.All, TripPictures.None).UsedBytes.Should().Be(4L * image.ByteCount);
        new TripFileVolume(TripFileVolume.WARNING_BYTES - 1).IsNearlyFull.Should().BeFalse();
        new TripFileVolume(TripFileVolume.WARNING_BYTES).IsNearlyFull.Should().BeTrue();
    }

    [TestMethod]
    public void WithDetails_AnyOtherType_KeepsTheImages()
    {
        var world = new TripsWorld();
        var extras = WishExtras.None with { Images = new WishImages([Image()]) };
        var place = world.AddWish(world.AddTripOfMyGroup(), "Gulf", WishKind.Place, extras: extras);

        place.WithDetails(new WishDetails("Gulf", WishKind.Theme)).Images.Should().BeSameAs(extras.Images);
    }

    #endregion Public Methods

    #region Private Methods

    private static string FingerprintOf(byte[] full, byte[] thumbnail) =>
        ImageFiles.Read(full, thumbnail).Value.ComputeFingerprint();

    private WishImage Image(int seed = 0, int minutes = 0) =>
        WishImage.Create(WishImageId.New(), _me, _now + Duration.FromMinutes(minutes), WebPBuilder.Files(seed)).Value;

    #endregion Private Methods
}
