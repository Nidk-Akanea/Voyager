using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

/// <summary>
/// The use cases of the files attached to a wish, together: each one checks the access, then runs a rule tested on
/// <see cref="WishAttachments"/>.
/// </summary>
[TestClass]
public sealed class WishAttachmentUseCasesTests
{
    #region Fields

    private static readonly byte[] _pdf = PdfBuilder.Bytes(bytes: 3 * 1024 * 1024);

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task WholeLifeOfAFile_BetweenTwoMembers()
    {
        var kayak = AddKayak();
        var id = WishAttachmentId.New();

        (await AddAsync(_world.Me, kayak.Id, id)).IsSuccess.Should().BeTrue();
        var received = (await GetAsync(_world.MemberB, kayak.Id, id)).Value;
        received.Name.Should().Be("programme.pdf");
        received.Content.ToArray().Should().Equal(_pdf);

        (await RenameAsync(_world.MemberB, kayak.Id, id, "Prices 2027")).IsSuccess.Should().BeTrue();
        var attachment = AttachmentsOf(kayak).Should().ContainSingle().Subject;
        (attachment.Name, attachment.ByteCount).Should().Be(("Prices 2027", _pdf.Length));
        attachment.AuthorId.Should().Be(_world.Me, "a name does not change who added it");
        attachment.CreatedAt.Should().Be(_world.Clock.GetCurrentInstant());
        (await GetAsync(_world.Me, kayak.Id, id)).Value.Name.Should().Be("Prices 2027");

        (await RemoveAsync(_world.MemberB, kayak.Id, id)).IsSuccess.Should().BeTrue();
        AttachmentsOf(kayak).Should().BeEmpty();
        (await GetAsync(_world.Me, kayak.Id, id)).ShouldFailWith(TripsErrors.AttachmentNotFound);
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
        _world.Wishes.BeforeNextChange = () => AddAsync(_world.MemberB, kayak.Id, WishAttachmentId.New());

        (await AddAsync(_world.Me, kayak.Id, WishAttachmentId.New())).IsSuccess.Should().BeTrue();

        AttachmentsOf(kayak).Should().HaveCount(2);
    }

    [TestMethod]
    public async Task AddAsync_WishDeletedMeanwhile_IsRefused()
    {
        var kayak = AddKayak();
        _world.Wishes.BeforeNextChange = () => _world.Wishes.DeleteAsync(kayak.Id, CancellationToken.None);

        (await AddAsync(_world.Me, kayak.Id, WishAttachmentId.New())).ShouldFailWith(TripsErrors.WishNotFound);
    }

    [TestMethod]
    public async Task AddAsync_TripWithImagesThatLeaveTooLittleRoom_IsRefused()
    {
        var trip = _world.AddTripOfMyGroup();
        var heavy = WishImage.Restore(
            WishImageId.New(), _world.Me, _world.Clock.GetCurrentInstant(), null, 1, 1, 499 * 1024 * 1024, "heavy");
        _world.AddWish(trip, "Sailing", extras: WishExtras.None with { Images = new WishImages([heavy]) });
        var kayak = _world.AddWish(trip, "Kayak");

        (await AddAsync(_world.Me, kayak.Id, WishAttachmentId.New())).ShouldFailWith(TripsErrors.NoRoomLeft);

        AttachmentsOf(kayak).Should().BeEmpty();
    }

    [TestMethod]
    public async Task RenameAsync_RemovedByAnotherMemberMeanwhile_IsRefused()
    {
        var kayak = AddKayak();
        var id = WishAttachmentId.New();
        await AddAsync(_world.Me, kayak.Id, id);
        _world.Wishes.BeforeNextChange = () => RemoveAsync(_world.MemberB, kayak.Id, id);

        (await RenameAsync(_world.Me, kayak.Id, id, "Prices")).ShouldFailWith(TripsErrors.AttachmentNotFound);
    }

    [TestMethod]
    public async Task EveryCall_MemberOfAnotherGroup_ReceivesWishNotFoundWhateverTheRequest()
    {
        var kayak = AddKayak();
        var id = WishAttachmentId.New();
        await AddAsync(_world.Me, kayak.Id, id);

        foreach (var call in EveryCall(_world.MemberC, kayak.Id, id))
        {
            (await call()).Should().Be(TripsErrors.WishNotFound);
        }

        (await AddAsync(_world.MemberC, kayak.Id, WishAttachmentId.New(), [])).ShouldFailWith(TripsErrors.WishNotFound);
        AttachmentsOf(kayak).Should().ContainSingle();
    }

    [TestMethod]
    public async Task AddAsync_ProgramNamedAsAPdf_SaysWhyAndKeepsNothing()
    {
        var kayak = AddKayak();

        (await AddAsync(_world.Me, kayak.Id, WishAttachmentId.New(), "MZ a program"u8.ToArray()))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.ATTACHMENT_FIELD, TripsErrors.NOT_A_PDF));

        AttachmentsOf(kayak).Should().BeEmpty();
    }

    [TestMethod]
    public async Task GetAsync_FileOfAnotherWish_IsNotFound()
    {
        var (kayak, sailing) = (AddKayak(), AddKayak());
        var id = WishAttachmentId.New();
        await AddAsync(_world.Me, kayak.Id, id);

        (await GetAsync(_world.Me, sailing.Id, id)).ShouldFailWith(TripsErrors.AttachmentNotFound);
    }

    [TestMethod]
    public void WhatHoldsAName_WrittenAsText_ShowsNothingOfIt()
    {
        object[] holders =
        [
            new AddWishAttachment.Command(_world.Me, WishId.New(), WishAttachmentId.New(), "Secret", _pdf),
            new RenameWishAttachment.Command(_world.Me, WishId.New(), WishAttachmentId.New(), "Secret"),
            new GetWishAttachment.NamedFile("Secret", _pdf),
        ];

        holders.Should().AllSatisfy(holder => holder.ToString().Should().NotContain("Secret"));
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Unit>> AddAsync(UserId caller, WishId wish, WishAttachmentId id, byte[]? content = null) =>
        new AddWishAttachment(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups, _world.Clock)
            .ExecuteAsync(new(caller, wish, id, "programme.pdf", content ?? _pdf), CancellationToken.None);

    private Wish AddKayak() => _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");

    private IReadOnlyList<WishAttachment> AttachmentsOf(Wish wish) => _world.Wishes.Find(wish.Id)!.Attachments.All;

    // Each gives why it is refused, or null.
    private IReadOnlyList<Func<Task<Error?>>> EveryCall(UserId caller, WishId wish, WishAttachmentId? known = null)
    {
        var attachment = known ?? WishAttachmentId.New();
        return
        [
            async () => ErrorOf(await AddAsync(caller, wish, attachment)),
            async () => ErrorOf(await RenameAsync(caller, wish, attachment, "Prices")),
            async () => ErrorOf(await GetAsync(caller, wish, attachment)),
            async () => ErrorOf(await RemoveAsync(caller, wish, attachment)),
        ];

        static Error? ErrorOf<T>(Result<T> result) => result.IsFailure ? result.Error : null;
    }

    private Task<Result<GetWishAttachment.NamedFile>> GetAsync(
        UserId caller,
        WishId wish,
        WishAttachmentId attachment) =>
        new GetWishAttachment(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, attachment), CancellationToken.None);

    private Task<Result<Unit>> RemoveAsync(UserId caller, WishId wish, WishAttachmentId attachment) =>
        new RemoveWishAttachment(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, attachment), CancellationToken.None);

    private Task<Result<Unit>> RenameAsync(UserId caller, WishId wish, WishAttachmentId attachment, string? name) =>
        new RenameWishAttachment(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, attachment, name), CancellationToken.None);

    #endregion Private Methods
}
