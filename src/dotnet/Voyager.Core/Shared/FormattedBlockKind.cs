namespace Voyager.Core.Shared;

/// <summary>
/// What a block of a <see cref="FormattedText"/> is. The storage keeps the numbers: they never change.
/// </summary>
public enum FormattedBlockKind
{
    /// <summary>A paragraph.</summary>
    Paragraph = 1,

    /// <summary>A line of a bulleted list. The bulleted lines that follow each other make one list.</summary>
    BulletItem = 2,

    /// <summary>A line of a numbered list. The numbered lines that follow each other make one list, counted from 1.</summary>
    NumberedItem = 3,
}
