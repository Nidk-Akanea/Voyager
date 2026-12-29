using AwesomeAssertions;

using Voyager.Core.Shared;

namespace Voyager.Core.Tests.Shared;

[TestClass]
public sealed class FormattedTextTests
{
    #region Public Methods

    [TestMethod]
    public void Clean_FormattingAndLists_StayAsWritten()
    {
        FormattedBlock[] blocks =
        [
            new(FormattedBlockKind.Paragraph, [new("Bring "), new("shoes", IsBold: true), new(" and "), new("water", IsBold: true, IsItalic: true)]),
            new(FormattedBlockKind.BulletItem, [new("One", IsItalic: true)]),
            new(FormattedBlockKind.NumberedItem, [new("Two")]),
        ];

        var text = FormattedText.Clean(blocks)!;

        text.Blocks.Should().Equal(blocks);
        text.ToPlainText().Should().Be("Bring shoes and water\nOne\nTwo");
    }

    [TestMethod]
    public void Clean_StarsAndDashes_AreNotInterpreted()
    {
        const string written = "- 2 * 15, *here* 1. <b>x</b>";

        var text = FormattedText.Clean([Paragraph(new FormattedRun(written))])!;

        text.Blocks.Should().Equal(Paragraph(new FormattedRun(written)));
    }

    [TestMethod]
    public void Clean_SpacesAndBlankLinesAround_GoAndThoseInTheMiddleStay()
    {
        var text = FormattedText.Clean(
        [
            Paragraph(),
            new(FormattedBlockKind.BulletItem, [new("  ", IsBold: true)]),
            Paragraph(new("  ", IsBold: true), new("  a "), new("b", IsBold: true)),
            Paragraph(),
            Paragraph(new("  c "), new("  ", IsItalic: true)),
            Paragraph(new FormattedRun("\t")),
        ])!;

        text.Blocks.Should().Equal(
            Paragraph(new("a "), new("b", IsBold: true)),
            Paragraph(),
            Paragraph(new FormattedRun("  c")));
    }

    [TestMethod]
    public void Clean_OneBlock_IsTrimmedOnBothSides() =>
        FormattedText.Clean([Paragraph(new FormattedRun(" a "))])!.Blocks.Should().Equal(Paragraph(new FormattedRun("a")));

    [TestMethod]
    public void Clean_InvisibleCharacters_Go() =>
        FormattedText.Clean([Paragraph(new FormattedRun("a\u202E\u0007\r\nb\uD800"))])!
            .ToPlainText().Should().Be("ab", "a line break makes another block, not a character");

    [TestMethod]
    public void Clean_Tab_IsASpace() =>
        FormattedText.Clean([Paragraph(new FormattedRun("Kayak\t15"))])!.ToPlainText().Should().Be("Kayak 15");

    [TestMethod]
    public void Clean_SameLook_IsEqualHoweverItIsCut()
    {
        var cut = FormattedText.Clean([Paragraph(new("Ka"), new("\u200B", IsBold: true), new("yak"), new("!", IsBold: true))])!;
        var whole = FormattedText.Clean([Paragraph(new("Kayak"), new("!", IsBold: true))])!;

        cut.Should().Be(whole);
        cut.GetHashCode().Should().Be(whole.GetHashCode());
        cut.Should().NotBe(FormattedText.Clean([Paragraph(new FormattedRun("Kayak!"))]));
        cut.Should().NotBe(FormattedText.Clean([new(FormattedBlockKind.BulletItem, whole.Blocks[0].Runs)]));
    }

    [TestMethod]
    [Timeout(30_000)]
    public void Clean_HundredsOfThousandsOfPieces_TakesNoTimeToSpeakOf()
    {
        var pieces = Enumerable.Repeat(new FormattedRun("a"), 800_000).ToArray();

        FormattedText.Clean([Paragraph(pieces)])!.Blocks[0].Runs.Should().ContainSingle().Which.Text.Should().HaveLength(800_000);
    }

    [TestMethod]
    public void Clean_NothingLeft_IsNull()
    {
        FormattedText.Clean([]).Should().BeNull();
        FormattedText.Clean([Paragraph(), Paragraph(new FormattedRun(" \u200B"))]).Should().BeNull();
    }

    [TestMethod]
    public void ToString_ShowsNothingOfWhatItHolds()
    {
        var run = new FormattedRun("Birthday of Child C");
        var text = FormattedText.Clean([Paragraph(run)])!;

        $"{run} {text.Blocks[0]} {text}".Should().Be("FormattedRun FormattedBlock FormattedText");
    }

    #endregion Public Methods

    #region Private Methods

    private static FormattedBlock Paragraph(params FormattedRun[] runs) => new(FormattedBlockKind.Paragraph, runs);

    #endregion Private Methods
}
