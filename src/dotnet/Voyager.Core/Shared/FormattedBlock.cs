namespace Voyager.Core.Shared;

/// <summary>
/// A paragraph or a line of a list in a <see cref="FormattedText"/>. A list has one level.
/// </summary>
/// <param name="Kind">What it is.</param>
/// <param name="Runs">Its pieces, in order; none for an empty line.</param>
public sealed record FormattedBlock(FormattedBlockKind Kind, IReadOnlyList<FormattedRun> Runs)
{
    #region Public Methods

    /// <summary>Whether another block says the same, written the same way.</summary>
    /// <param name="other">The other block.</param>
    /// <returns>True when they have the same kind and the same pieces.</returns>
    public bool Equals(FormattedBlock? other) =>
        other is not null && Kind == other.Kind && Runs.SequenceEqual(other.Runs);

    /// <inheritdoc />
    public override int GetHashCode()
    {
        var hash = default(HashCode);
        hash.Add(Kind);
        foreach (var run in Runs)
        {
            hash.Add(run);
        }

        return hash.ToHashCode();
    }

    /// <summary>The characters, without the formatting.</summary>
    /// <returns>The text of the pieces, one after the other.</returns>
    public string ToPlainText() => string.Concat(Runs.Select(run => run.Text));

    /// <summary>The name of the type, and nothing of what it holds.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(FormattedBlock);

    #endregion Public Methods
}
