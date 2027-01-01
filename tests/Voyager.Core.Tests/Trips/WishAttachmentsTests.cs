using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

/// <summary>
/// The rules of the files attached to a wish: what they are, their names, and how many a wish and a trip take.
/// </summary>
[TestClass]
public sealed class WishAttachmentsTests
{
    #region Fields

    private static readonly TripFileVolume _emptyTrip = new(0);
    private static readonly Instant _now = Instant.FromUtc(2026, 12, 30, 9, 0);

    private readonly UserId _me = UserId.New();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public void File_LargestAllowed_IsAcceptedAndKeptAsItIs()
    {
        var content = PdfBuilder.Bytes(bytes: WishAttachmentFile.MAXIMUM_BYTES);

        WishAttachmentFile.Read(content).Value.Content.ToArray().Should().Equal(content);
    }

    [TestMethod]
    public void File_NotAPdfOrTooHeavy_IsRefused()
    {
        byte[] program = [.. "MZ"u8, .. PdfBuilder.Bytes()];
        (byte[] Content, string Code)[] refused =
        [
            ([], "attachment-not-a-pdf"),
            ("%PDF"u8.ToArray(), "attachment-not-a-pdf"),
            ("%pdf-1.7"u8.ToArray(), "attachment-not-a-pdf"),
            (program, "attachment-not-a-pdf"),
            (PdfBuilder.Bytes(bytes: WishAttachmentFile.MAXIMUM_BYTES + 1), "attachment-too-large"),
        ];

        foreach (var (content, code) in refused)
        {
            WishAttachmentFile.Read(content).Error.Code.Should().Be(code);
        }
    }

    [TestMethod]
    public void Create_KeepsWhatIsKnownOfTheFile()
    {
        var file = PdfBuilder.File();

        var attachment = Create("  programme\u0000 d’été.pdf ", file, _now + Duration.FromNanoseconds(100)).Value;

        (attachment.Name, attachment.ByteCount).Should().Be(("programme d’été.pdf", 64));
        attachment.CreatedAt.Should().Be(_now, "the storage keeps microseconds");
        WishAttachment.Create(new WishAttachmentId(Guid.Empty), _me, _now, "programme.pdf", file)
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.ID_FIELD, TripsErrors.REQUIRED));
    }

    [TestMethod]
    public void Create_NameOfAFileThatIsTooLong_KeepsItsStart()
    {
        // An accent of its own, so two code units for one character.
        var letters = string.Concat(Enumerable.Repeat("e\u0301", 99));

        Create($"{letters} xyz").Value.Name.Should().Be(letters, "the space that ends the start goes");
        Create($"{letters}xyz").Value.Name.Should().Be($"{letters}x");
        Create($"{letters}x").Value.Name.Should().Be($"{letters}x");

        // A PDF keeps its extension, which would otherwise be cut in two.
        var exact = $"{new string('a', 96)}.pdf";
        Create(exact).Value.Name.Should().Be(exact);
        Create($"{new string('a', 97)}.pdf").Value.Name.Should().Be(exact);
        Create($"{new string('a', 300)}.PDF").Value.Name.Should().Be($"{new string('a', 96)}.PDF");

        // A single character that weighs more than a hundred may.
        Create($"a{new string('\u0301', 5000)}")
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.ATTACHMENT_NAME_FIELD, TripsErrors.REQUIRED));
    }

    [TestMethod]
    [DataRow(null)]
    [DataRow(" ")]
    public void CreateAndRename_NoName_AreRefused(string? name)
    {
        var refusal = TripsErrors.Invalid(TripsErrors.ATTACHMENT_NAME_FIELD, TripsErrors.REQUIRED);

        Create(name).ShouldFailWith(refusal);
        Attachment().Rename(name).ShouldFailWith(refusal);
    }

    [TestMethod]
    public void Fingerprint_ChangesWithTheContentOnly()
    {
        PdfBuilder.File(seed: 1).ComputeFingerprint().Should()
            .Be(PdfBuilder.File(seed: 1).ComputeFingerprint())
            .And.NotBe(PdfBuilder.File(seed: 2).ComputeFingerprint());
    }

    [TestMethod]
    public void Add_InAnyOrder_IsKeptInTheOrderOfTheAdditions()
    {
        var (second, first) = (Attachment(minutes: 1), Attachment());

        var attachments = WishAttachments.None.Add(second, _emptyTrip).Value.Add(first, _emptyTrip).Value;

        attachments.All.Should().Equal(first, second);
    }

    [TestMethod]
    public void Add_SentAgain_ChangesNothing_EvenRenamedSinceAndWithoutAnyRoom()
    {
        var attachment = Attachment(seed: 1);
        var attachments = WishAttachments.None.Add(attachment, _emptyTrip).Value.Rename(attachment.Id, "Prices").Value;
        var full = new TripFileVolume(TripFileVolume.MAXIMUM_BYTES);

        attachments.Add(attachment, full).Value.Should().BeSameAs(attachments);

        var other = WishAttachment.Create(attachment.Id, _me, _now, "programme.pdf", PdfBuilder.File(seed: 2)).Value;
        var ofSomeoneElse =
            WishAttachment.Create(attachment.Id, UserId.New(), _now, "programme.pdf", PdfBuilder.File(seed: 1)).Value;
        attachments.Add(other, _emptyTrip).ShouldFailWith(TripsErrors.IdAlreadyUsed);
        attachments.Add(ofSomeoneElse, _emptyTrip).ShouldFailWith(TripsErrors.IdAlreadyUsed);
    }

    [TestMethod]
    public void Add_SixthFile_IsRefused()
    {
        var attachments = new WishAttachments(
            Enumerable.Range(0, WishAttachments.MAXIMUM_COUNT - 1).Select(_ => Attachment()));

        var five = attachments.Add(Attachment(), _emptyTrip).Value;

        five.Add(Attachment(), _emptyTrip).ShouldFailWith(TripsErrors.TooManyAttachments);
    }

    [TestMethod]
    public void Add_UpToTheLastByteOfTheTrip_IsAccepted()
    {
        var attachment = Attachment();
        var room = new TripFileVolume(TripFileVolume.MAXIMUM_BYTES - attachment.ByteCount);

        WishAttachments.None.Add(attachment, room).IsSuccess.Should().BeTrue();
        WishAttachments.None.Add(attachment, new TripFileVolume(room.UsedBytes + 1))
            .ShouldFailWith(TripsErrors.NoRoomLeft);
    }

    [TestMethod]
    public void Rename_CleansAndReplacesTheName()
    {
        var attachment = Attachment();
        var attachments = WishAttachments.None.Add(attachment, _emptyTrip).Value;

        var renamed = attachments.Rename(attachment.Id, "  Grille\u0000 des prix ").Value;

        var after = renamed.All.Should().ContainSingle().Subject;
        after.Name.Should().Be("Grille des prix");
        after.IsTheSameAdditionAs(attachment).Should().BeTrue("only the name changed");
        renamed.Rename(attachment.Id, "Grille des prix").Value.Should().BeSameAs(renamed);
        renamed.Rename(attachment.Id, new string('a', 100)).IsSuccess.Should().BeTrue();
        renamed.Rename(attachment.Id, new string('a', 101))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.ATTACHMENT_NAME_FIELD, TripsErrors.TOO_LONG));
    }

    [TestMethod]
    public void RenameAndRemove_FileThatIsGone_AreRefused()
    {
        var attachment = Attachment();
        var attachments = WishAttachments.None.Add(attachment, _emptyTrip).Value.Remove(attachment.Id).Value;

        attachments.All.Should().BeEmpty();
        attachments.Rename(attachment.Id, "Prices").ShouldFailWith(TripsErrors.AttachmentNotFound);
        attachments.Remove(attachment.Id).ShouldFailWith(TripsErrors.AttachmentNotFound);
    }

    [TestMethod]
    public void Remove_FileRenamedMeanwhile_IsRefusedUnlessTheMemberDidNotSayWhatTheyRead()
    {
        var attachment = Attachment();
        var attachments = WishAttachments.None.Add(attachment, _emptyTrip).Value.Rename(attachment.Id, "Prices").Value;

        attachments.Remove(attachment.Id, new(attachment.Name)).ShouldFailWith(TripsErrors.AttachmentNameChanged);
        attachments.Remove(attachment.Id, new("Prices")).Value.All.Should().BeEmpty();
        attachments.Remove(attachment.Id).Value.All.Should().BeEmpty();
    }

    [TestMethod]
    public void Volume_CountsTheImagesAndTheAttachedFilesTogether()
    {
        var world = new TripsWorld();
        var trip = world.AddTripOfMyGroup();
        var images = WebPBuilder.Files();
        var image = WishImage.Create(WishImageId.New(), _me, _now, images).Value;
        var attachments = new WishAttachments([Attachment(), Attachment()]);
        var both = WishExtras.None with { Images = new WishImages([image]), Attachments = attachments };
        world.AddWish(trip, "Kayak", extras: both);
        world.AddWish(trip, "Sailing", extras: WishExtras.None with { Attachments = attachments });

        TripFileVolume.Of(world.Wishes.All, TripPictures.None).UsedBytes.Should().Be(images.ByteCount + (4 * 64));
    }

    [TestMethod]
    public void WithDetails_AnyOtherType_KeepsTheFiles()
    {
        var world = new TripsWorld();
        var extras = WishExtras.None with { Attachments = new WishAttachments([Attachment()]) };
        var place = world.AddWish(world.AddTripOfMyGroup(), "Gulf", WishKind.Place, extras: extras);

        place.WithDetails(new WishDetails("Gulf", WishKind.Theme)).Attachments.Should().BeSameAs(extras.Attachments);
    }

    #endregion Public Methods

    #region Private Methods

    private WishAttachment Attachment(int seed = 0, int minutes = 0) =>
        Create("programme.pdf", PdfBuilder.File(seed), _now + Duration.FromMinutes(minutes)).Value;

    private Result<WishAttachment> Create(string? name, WishAttachmentFile? file = null, Instant? at = null) =>
        WishAttachment.Create(WishAttachmentId.New(), _me, at ?? _now, name, file ?? PdfBuilder.File());

    #endregion Private Methods
}
