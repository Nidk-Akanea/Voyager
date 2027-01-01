using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Contracts;

/// <summary>
/// What <see cref="IWishAttachmentRepository"/> promises, run on the fake of the core and on PostgreSQL, like
/// <see cref="WishRepositoryContract"/>.
/// </summary>
[TestClass]
public abstract class WishAttachmentRepositoryContract
{
    private static readonly Instant _now = Instant.FromUtc(2026, 12, 30, 9, 0);

    private readonly UserId _me = UserId.New();

    protected abstract IWishAttachmentRepository Attachments { get; }

    protected abstract IWishBoardRepository Board { get; }

    protected abstract IWishImageRepository Images { get; }

    protected abstract IWishRepository Wishes { get; }

    [TestMethod]
    public async Task AddRenameAndRemove_ReadBackTheSameEachTime()
    {
        var kayak = await AddWishAsync(await NewTripAsync());
        var (secondFile, firstFile) = (PdfBuilder.File(seed: 2, bytes: 3 * 1024 * 1024), PdfBuilder.File(seed: 1));
        var (second, first) = (Attachment(secondFile, minutes: 1), Attachment(firstFile));

        await SaveAsync(kayak, second, secondFile);
        await SaveAsync(kayak, first, firstFile);
        (await AttachmentsOfAsync(kayak))
            .Should().BeEquivalentTo([first, second], options => options.WithStrictOrdering());
        await ShouldHaveFileAsync(kayak, first.Id, firstFile);
        await ShouldHaveFileAsync(kayak, second.Id, secondFile);

        await ChangeAsync(kayak, attachments => attachments.Rename(first.Id, "Prices"));
        (await AttachmentsOfAsync(kayak)).Select(attachment => attachment.Name).Should().Equal("Prices", second.Name);
        await ChangeAsync(kayak, attachments => attachments.Rename(first.Id, first.Name));

        await ChangeAsync(kayak, attachments => attachments.Remove(second.Id));
        (await AttachmentsOfAsync(kayak)).Should().ContainSingle().Which.Should().BeEquivalentTo(first);
        await ShouldHaveNoFileAsync(kayak, second.Id);
        await ShouldHaveFileAsync(kayak, first.Id, firstFile);
    }

    [TestMethod]
    public async Task Add_SentAgain_ChangesNothing_AndAnotherContentIsRefused()
    {
        var kayak = await AddWishAsync(await NewTripAsync());
        var file = PdfBuilder.File(seed: 1);
        var attachment = Attachment(file);
        await SaveAsync(kayak, attachment, file);

        await SaveAsync(kayak, Attachment(file, minutes: 5, id: attachment.Id), file);
        var other = PdfBuilder.File(seed: 2);
        (await Attachments.AddAsync(kayak, Attachment(other, id: attachment.Id), other, CancellationToken.None))
            .ShouldFailWith(TripsErrors.IdAlreadyUsed);

        (await AttachmentsOfAsync(kayak)).Should().ContainSingle().Which.Should().BeEquivalentTo(attachment);
        await ShouldHaveFileAsync(kayak, attachment.Id, file);
    }

    [TestMethod]
    public async Task Add_IdentifierOfAFileOfAnotherWish_IsRefusedAndNothingChanges()
    {
        var trip = await NewTripAsync();
        var (kayak, sailing) = (await AddWishAsync(trip), await AddWishAsync(trip));
        var file = PdfBuilder.File();
        var attachment = Attachment(file);
        await SaveAsync(kayak, attachment, file);

        (await Attachments.AddAsync(sailing, attachment, file, CancellationToken.None))
            .ShouldFailWith(TripsErrors.IdAlreadyUsed);

        (await AttachmentsOfAsync(sailing)).Should().BeEmpty();
        await ShouldHaveNoFileAsync(sailing, attachment.Id);
        await ShouldHaveFileAsync(kayak, attachment.Id, file);
    }

    [TestMethod]
    public async Task Add_SixthFile_IsRefusedAndNothingIsKept()
    {
        var kayak = await AddWishAsync(await NewTripAsync());
        var file = PdfBuilder.File();
        for (var count = 0; count < WishAttachments.MAXIMUM_COUNT; count++)
        {
            await SaveAsync(kayak, Attachment(file), file);
        }

        var sixth = Attachment(file);
        (await Attachments.AddAsync(kayak, sixth, file, CancellationToken.None))
            .ShouldFailWith(TripsErrors.TooManyAttachments);

        (await AttachmentsOfAsync(kayak)).Should().HaveCount(WishAttachments.MAXIMUM_COUNT);
        await ShouldHaveNoFileAsync(kayak, sixth.Id);
    }

    [TestMethod]
    public async Task Add_FileOrImage_CountsTheFilesOfTheOtherKindOnEveryWishOfTheTrip()
    {
        var trip = await NewTripAsync();
        var (kayak, sailing) = (await AddWishAsync(trip), await AddWishAsync(trip));
        var (file, images) = (PdfBuilder.File(), WebPBuilder.Files());

        // They say what they weigh: no need for files that do.
        var heavyFile = WishAttachment.Restore(
            WishAttachmentId.New(), _me, _now, "heavy", Half(file.Content.Length), "heavy");
        var heavyImage = WishImage.Restore(WishImageId.New(), _me, _now, null, 1, 1, Half(images.ByteCount), "heavy");
        await SaveAsync(kayak, heavyFile, file);
        (await Images.AddAsync(sailing, heavyImage, images, CancellationToken.None)).IsSuccess.Should().BeTrue();
        await SaveAsync(sailing, Attachment(file), file);
        var last = WishImage.Create(WishImageId.New(), _me, _now, images).Value;
        (await Images.AddAsync(kayak, last, images, CancellationToken.None)).IsSuccess.Should().BeTrue();

        (await Attachments.AddAsync(kayak, Attachment(file), file, CancellationToken.None))
            .ShouldFailWith(TripsErrors.NoRoomLeft);
        var oneMore = WishImage.Create(WishImageId.New(), _me, _now, images).Value;
        (await Images.AddAsync(sailing, oneMore, images, CancellationToken.None))
            .ShouldFailWith(TripsErrors.NoRoomLeft);
        TripFileVolume.Of(await Wishes.ListByTripAsync(trip, CancellationToken.None), TripPictures.None)
            .UsedBytes.Should().Be(TripFileVolume.MAXIMUM_BYTES, "the storage and the board count the same files");

        // Half of the room of a trip, once a small file is added too.
        static int Half(int small) => (int)(TripFileVolume.MAXIMUM_BYTES / 2) - small;
    }

    [TestMethod]
    public async Task EveryChange_WishThatIsGone_IsRefused()
    {
        var file = PdfBuilder.File();

        (await Attachments.AddAsync(WishId.New(), Attachment(file), file, CancellationToken.None))
            .ShouldFailWith(TripsErrors.WishNotFound);
        (await Attachments.ChangeAsync(WishId.New(), Result.Success, CancellationToken.None))
            .ShouldFailWith(TripsErrors.WishNotFound);
    }

    [TestMethod]
    public async Task Change_Refused_KeepsEverythingAndSaysWhy()
    {
        var kayak = await AddWishAsync(await NewTripAsync());
        var file = PdfBuilder.File();
        var attachment = Attachment(file);
        await SaveAsync(kayak, attachment, file);

        (await Attachments.ChangeAsync(
                kayak, attachments => attachments.Remove(WishAttachmentId.New()), CancellationToken.None))
            .ShouldFailWith(TripsErrors.AttachmentNotFound);

        await ShouldHaveFileAsync(kayak, attachment.Id, file);
    }

    [TestMethod]
    public async Task OtherChangesOfTheWish_KeepItsFiles()
    {
        var trip = await NewTripAsync();
        var kayak = await AddWishAsync(trip);
        var file = PdfBuilder.File();
        var attachment = Attachment(file);
        await SaveAsync(kayak, attachment, file);

        await Wishes.UpdateAsync(kayak, new WishDetails("Canoe", WishKind.Unclassified), CancellationToken.None);
        await Board.ChangeStatusAsync(kayak, WishStatus.ToWorkOn, confirmed: false, CancellationToken.None);
        await Board.GiveOpinionAsync(
            kayak, WishOpinion.Restore(_me, WishOpinionLevel.LoveIt, null), CancellationToken.None);

        (await Wishes.ListByTripAsync(trip, CancellationToken.None))
            .Should().ContainSingle().Which.Attachments.All
            .Should().ContainSingle().Which.Should().BeEquivalentTo(attachment);
        await ShouldHaveFileAsync(kayak, attachment.Id, file);
    }

    [TestMethod]
    public async Task DeleteWish_DeletesItsFilesAndTheirContent()
    {
        var trip = await NewTripAsync();
        var kayak = await AddWishAsync(trip);
        var file = PdfBuilder.File();
        var attachment = Attachment(file);
        await SaveAsync(kayak, attachment, file);

        await Wishes.DeleteAsync(kayak, CancellationToken.None);
        await AddWishAsync(trip, kayak);

        (await AttachmentsOfAsync(kayak)).Should().BeEmpty();
        await ShouldHaveNoFileAsync(kayak, attachment.Id);
        await SaveAsync(kayak, attachment, file);
    }

    protected abstract Task<TripId> NewTripAsync();

    private async Task<WishId> AddWishAsync(TripId trip, WishId? id = null)
    {
        var wish = Wish.Create(id ?? WishId.New(), trip, _me, _now, new WishDetails("Kayak", WishKind.Activity)).Value;
        (await Wishes.TryAddAsync(wish, CancellationToken.None)).Should().BeTrue("the wish is made to be kept");
        return wish.Id;
    }

    private WishAttachment Attachment(WishAttachmentFile file, int minutes = 0, WishAttachmentId? id = null) =>
        WishAttachment.Create(
            id ?? WishAttachmentId.New(), _me, _now + Duration.FromMinutes(minutes), "programme.pdf", file).Value;

    private async Task<IReadOnlyList<WishAttachment>> AttachmentsOfAsync(WishId wish) =>
        (await Wishes.FindAsync(wish, CancellationToken.None))?.Attachments.All
        ?? throw new AssertFailedException("The wish is expected to exist.");

    private async Task ChangeAsync(WishId wish, Func<WishAttachments, Result<WishAttachments>> change) =>
        (await Attachments.ChangeAsync(wish, change, CancellationToken.None)).IsSuccess.Should().BeTrue();

    private async Task SaveAsync(WishId wish, WishAttachment attachment, WishAttachmentFile file) =>
        (await Attachments.AddAsync(wish, attachment, file, CancellationToken.None)).IsSuccess.Should().BeTrue();

    private async Task ShouldHaveFileAsync(WishId wish, WishAttachmentId attachment, WishAttachmentFile file)
    {
        var content = await Attachments.ReadAsync(wish, attachment, CancellationToken.None);
        content!.Value.Span.SequenceEqual(file.Content.Span).Should().BeTrue("the file is kept as it is");
    }

    private async Task ShouldHaveNoFileAsync(WishId wish, WishAttachmentId attachment) =>
        (await Attachments.ReadAsync(wish, attachment, CancellationToken.None)).Should().BeNull();
}
