namespace Voyager.Core.Trips;

/// <summary>
/// What a member types about a wish, before it is checked.
/// </summary>
/// <param name="Text">The text: required, 1 to 200 characters.</param>
/// <param name="Note">A free text: optional, 1,000 characters at most, the only one that keeps line breaks.</param>
/// <param name="Kind">The type; <see cref="WishKind.Unclassified"/> until the wish is classed.</param>
/// <remarks>
/// Personal data: a wish may name a person ("the birthday of Child C"). The text of a record would write it, in a log
/// or in the message of a failed test. It writes none, and neither does the command that holds it.
/// </remarks>
public sealed record WishDetails(string? Text, string? Note, WishKind Kind)
{
    /// <summary>The name of the type, and nothing of what it holds.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(WishDetails);
}
