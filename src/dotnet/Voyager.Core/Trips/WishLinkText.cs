namespace Voyager.Core.Trips;

/// <summary>
/// What a link says: its address and its name, which go together.
/// </summary>
/// <param name="Address">The address of the page.</param>
/// <param name="Name">What the members call it; null for none.</param>
/// <remarks>Personal data, as <see cref="WishLink"/>: the text of a record would write it.</remarks>
public sealed record WishLinkText(string Address, string? Name)
{
    /// <summary>The name of the type, and nothing of what it holds.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(WishLinkText);
}
