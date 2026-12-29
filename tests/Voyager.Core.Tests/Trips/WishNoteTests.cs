using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class WishNoteTests
{
    #region Fields

    private static readonly Error _tooLong = TripsErrors.Invalid(TripsErrors.NOTE_FIELD, TripsErrors.TOO_LONG);

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public void Validate_5000Characters_AreKeptAndOneMoreIsRefusedWhateverTheFormatting()
    {
        Validate(Paragraph(new("Bold", IsBold: true), new(new string('a', 4996)))).ShouldSucceed();
        Validate(Paragraph(new("Bold", IsBold: true), new(new string('a', 4997)))).ShouldFailWith(_tooLong);
    }

    [TestMethod]
    public void Validate_NewLine_CountsAsACharacter()
    {
        Validate(Paragraph(new FormattedRun("a")), Paragraph(new FormattedRun(new string('b', 4998)))).ShouldSucceed();
        Validate(Paragraph(new FormattedRun("a")), Paragraph(new FormattedRun(new string('b', 4999)))).ShouldFailWith(_tooLong);
    }

    [TestMethod]
    public void Validate_ThousandsOfEmptyBlocks_AreRefused()
    {
        var empty = Enumerable.Repeat(Paragraph(), 5000);

        Validate([Paragraph(new FormattedRun("a")), .. empty, Paragraph(new FormattedRun("b"))]).ShouldFailWith(_tooLong);
    }

    [TestMethod]
    public void Validate_ThousandsOfPiecesInOneCharacter_AreRefused()
    {
        // An accent alone in its piece is not a character of its own: the letter and its accents count as one.
        var accents = Enumerable.Range(0, 5000).Select(index => new FormattedRun("\u0301", IsBold: index % 2 == 0));

        Validate(Paragraph([new FormattedRun("e"), .. accents])).ShouldFailWith(_tooLong);
    }

    [TestMethod]
    public void Validate_NothingLeft_IsNoNote()
    {
        Validate().Value.Should().BeNull();
        Validate(Paragraph(new FormattedRun("  "))).Value.Should().BeNull();
    }

    [TestMethod]
    [DataRow(0)]
    [DataRow(4)]
    public void Validate_KindThatDoesNotExist_IsRefused(int kind) =>
        Validate(new FormattedBlock((FormattedBlockKind)kind, []))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.NOTE_FIELD, TripsErrors.MALFORMED));

    [TestMethod]
    public void Change_VersionThatWasRead_MakesTheNextOne()
    {
        var note = WishNote.None.Change(Text("Mine"), 0).ShouldSucceed();
        note.Should().Be(new WishNote(Text("Mine"), 1));

        note.Change(null, 1).ShouldSucceed().Should().Be(new WishNote(null, 2));
    }

    [TestMethod]
    public void Change_AnotherVersion_IsRefusedUnlessItAlreadySaysSo()
    {
        var note = new WishNote(Text("Theirs"), 3);

        note.Change(Text("Mine"), 2).ShouldFailWith(TripsErrors.NoteChanged);
        note.Change(null, 2).ShouldFailWith(TripsErrors.NoteChanged);
        note.Change(Text("Theirs"), 2).ShouldSucceed().Should().BeSameAs(note);
    }

    [TestMethod]
    public void ToString_ShowsNothingOfWhatItSays() =>
        new WishNote(Text("Birthday of Child C"), 1).ToString().Should().NotContain("Birthday");

    #endregion Public Methods

    #region Private Methods

    private static FormattedBlock Paragraph(params FormattedRun[] runs) => new(FormattedBlockKind.Paragraph, runs);

    private static FormattedText Text(string text) => FormattedText.Clean([Paragraph(new FormattedRun(text))])!;

    private static Result<FormattedText?> Validate(params FormattedBlock[] blocks) => WishNote.Validate(blocks);

    #endregion Private Methods
}
