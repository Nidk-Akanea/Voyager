namespace Voyager.Core.Trips;

/// <summary>
/// What a member read of a part of a wish before they changed it, so that no one erases what another member gave meanwhile
/// without knowing it. A change that comes without it takes the place of whatever is there.
/// </summary>
/// <typeparam name="T">The type of the part, compared by its value.</typeparam>
/// <param name="Value">What they read.</param>
public sealed record ReadValue<T>(T Value)
{
    /// <summary>The name of the type, and nothing of what it holds: a text, a place or a period is personal data.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(ReadValue);
}
