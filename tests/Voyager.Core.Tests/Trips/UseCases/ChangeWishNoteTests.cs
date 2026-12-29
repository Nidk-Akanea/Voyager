using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

/// <summary>
/// The use case of the note of a wish: who may change it and when. What it may be is tested on <see cref="WishNote"/> and
/// <see cref="FormattedText"/>.
/// </summary>
[TestClass]
public sealed class ChangeWishNoteTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ExecuteAsync_TwoMembersInTurn_ChangeItThenRemoveItWhateverTheTypeAndTheStatus()
    {
        foreach (var kind in Enum.GetValues<WishKind>())
        {
            foreach (var status in Enum.GetValues<WishStatus>())
            {
                var wish = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak", kind, status: status);

                (await ChangeAsync(_world.Me, wish, "Mine", 0)).ShouldSucceed();
                NoteOf(wish).Text!.ToPlainText().Should().Be("Mine");
                (await ChangeAsync(_world.MemberB, wish, "Theirs", 1)).ShouldSucceed();
                NoteOf(wish).Text!.ToPlainText().Should().Be("Theirs");
                (await ChangeAsync(_world.Me, wish, " ", 2)).ShouldSucceed();
                NoteOf(wish).Should().Be(new WishNote(null, 3));
            }
        }
    }

    [TestMethod]
    public async Task ExecuteAsync_AnotherMemberWritesMeanwhile_IsRefusedAndTheirsStays()
    {
        var wish = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");
        _world.Wishes.BeforeNextChange = () => ChangeAsync(_world.MemberB, wish, "Theirs", 0);

        (await ChangeAsync(_world.Me, wish, "Mine", 0)).ShouldFailWith(TripsErrors.NoteChanged);
        NoteOf(wish).Text!.ToPlainText().Should().Be("Theirs");

        (await ChangeAsync(_world.Me, wish, "Mine", 1)).ShouldSucceed();
        NoteOf(wish).Text!.ToPlainText().Should().Be("Mine", "it was sent again once theirs was read");
    }

    [TestMethod]
    public async Task ExecuteAsync_TooLong_IsRefusedAndTheNoteStays()
    {
        var wish = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");
        await ChangeAsync(_world.Me, wish, "Mine", 0);

        (await ChangeAsync(_world.Me, wish, new string('a', 5001), 1))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.NOTE_FIELD, TripsErrors.TOO_LONG));

        NoteOf(wish).Version.Should().Be(1);
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfAnotherGroup_IsRefusedAsNotFoundWhateverTheyWrite()
    {
        var wish = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");

        (await ChangeAsync(_world.MemberC, wish, "Mine", 0)).ShouldFailWith(TripsErrors.WishNotFound);
        (await ChangeAsync(_world.MemberC, wish, new string('a', 5001), 0)).ShouldFailWith(TripsErrors.WishNotFound);
        NoteOf(wish).Should().Be(WishNote.None);
    }

    [TestMethod]
    public async Task ExecuteAsync_DeletedMeanwhile_IsRefusedAsNotFound()
    {
        var wish = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak");
        _world.Wishes.BeforeNextChange = () => _world.Wishes.DeleteAsync(wish.Id, CancellationToken.None);

        (await ChangeAsync(_world.Me, wish, "Mine", 0)).ShouldFailWith(TripsErrors.WishNotFound);
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Unit>> ChangeAsync(UserId caller, Wish wish, string text, int readVersion) =>
        new ChangeWishNote(_world.Wishes, _world.Trips, _world.Groups).ExecuteAsync(
            new(caller, wish.Id, [new FormattedBlock(FormattedBlockKind.Paragraph, [new FormattedRun(text)])], readVersion),
            CancellationToken.None);

    private WishNote NoteOf(Wish wish) => _world.Wishes.Find(wish.Id)!.Note;

    #endregion Private Methods
}
