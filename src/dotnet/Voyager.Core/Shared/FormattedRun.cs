namespace Voyager.Core.Shared;

/// <summary>
/// A piece of a <see cref="FormattedBlock"/> that is written the same way from end to end.
/// </summary>
/// <param name="Text">The characters, on one line.</param>
/// <param name="IsBold">Whether it is in bold.</param>
/// <param name="IsItalic">Whether it is in italics.</param>
/// <remarks>May hold personal data, which the text of a record would write.</remarks>
public sealed record FormattedRun(string Text, bool IsBold = false, bool IsItalic = false)
{
    /// <summary>The name of the type, and nothing of what it holds.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(FormattedRun);
}
