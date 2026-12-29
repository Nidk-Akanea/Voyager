using System.Text;

namespace Voyager.Core.Shared;

/// <summary>
/// A text with bold, italics and lists: a sequence of blocks, which says nothing else (ADR-0022). It is immutable and
/// never empty. However its pieces were cut, two texts with the same characters and the same formatting are equal.
/// </summary>
/// <remarks>May hold personal data: <see cref="ToString"/> writes none of it.</remarks>
public sealed class FormattedText : IEquatable<FormattedText>
{
    #region Private Constructors

    private FormattedText(IReadOnlyList<FormattedBlock> blocks) => Blocks = blocks;

    #endregion Private Constructors

    #region Properties

    /// <summary>The blocks, in order. Neither the first nor the last is blank.</summary>
    public IReadOnlyList<FormattedBlock> Blocks { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>
    /// Cleans what a user wrote, as every text (<see cref="CleanText"/>): the blank blocks and the spaces around it go,
    /// with the control and the invisible characters. The empty lines in the middle stay.
    /// </summary>
    /// <param name="blocks">The blocks, as sent.</param>
    /// <returns>The text; null when nothing is left.</returns>
    public static FormattedText? Clean(IEnumerable<FormattedBlock> blocks)
    {
        ArgumentNullException.ThrowIfNull(blocks);
        var cleaned = blocks.Select(Clean).ToList();
        var first = cleaned.FindIndex(IsNotBlank);
        if (first < 0)
        {
            return null;
        }

        cleaned = cleaned[first..(cleaned.FindLastIndex(IsNotBlank) + 1)];
        cleaned[0] = TrimStart(cleaned[0]);
        cleaned[^1] = TrimEnd(cleaned[^1]);
        return new FormattedText(cleaned);
    }

    /// <summary>Rebuilds a text that was already cleaned, as the storage gives it back.</summary>
    /// <param name="blocks">The blocks.</param>
    /// <returns>The text.</returns>
    public static FormattedText Restore(IEnumerable<FormattedBlock> blocks) => new([.. blocks]);

    /// <inheritdoc />
    public bool Equals(FormattedText? other) => other is not null && Blocks.SequenceEqual(other.Blocks);

    /// <inheritdoc />
    public override bool Equals(object? obj) => Equals(obj as FormattedText);

    /// <inheritdoc />
    public override int GetHashCode()
    {
        var hash = default(HashCode);
        foreach (var block in Blocks)
        {
            hash.Add(block);
        }

        return hash.ToHashCode();
    }

    /// <summary>The characters, without the formatting: a line for each block, without the marks of the lists.</summary>
    /// <returns>The plain text.</returns>
    public string ToPlainText() => string.Join('\n', Blocks.Select(block => block.ToPlainText()));

    /// <summary>The name of the type, and nothing of what it holds.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(FormattedText);

    #endregion Public Methods

    #region Private Methods

    // The pieces that follow each other with the same formatting become one, and the empty ones go. Built in one go: a
    // request may hold hundreds of thousands of pieces.
    private static FormattedBlock Clean(FormattedBlock block)
    {
        var runs = new List<FormattedRun>();
        var text = new StringBuilder();
        FormattedRun? look = null;
        foreach (var run in block.Runs)
        {
            // A tab, as a pasted table has, separates words.
            var stripped = CleanText.Strip(run.Text.Replace('\t', ' '));
            if (stripped.Length == 0)
            {
                continue;
            }

            if (look is not null && (look.IsBold != run.IsBold || look.IsItalic != run.IsItalic))
            {
                EndRun();
            }

            look = run;
            text.Append(stripped);
        }

        EndRun();
        return block with { Runs = runs };

        void EndRun()
        {
            if (look is not null)
            {
                runs.Add(look with { Text = text.ToString() });
                text.Clear();
            }
        }
    }

    private static bool IsNotBlank(FormattedBlock block) => block.Runs.Any(run => !string.IsNullOrWhiteSpace(run.Text));

    private static FormattedBlock TrimEnd(FormattedBlock block)
    {
        var last = block.Runs.ToList().FindLastIndex(run => !string.IsNullOrWhiteSpace(run.Text));
        var kept = block.Runs[last];
        return block with { Runs = [.. block.Runs.Take(last), kept with { Text = kept.Text.TrimEnd() }] };
    }

    private static FormattedBlock TrimStart(FormattedBlock block)
    {
        var kept = block.Runs.SkipWhile(run => string.IsNullOrWhiteSpace(run.Text)).ToList();
        kept[0] = kept[0] with { Text = kept[0].Text.TrimStart() };
        return block with { Runs = kept };
    }

    #endregion Private Methods
}
