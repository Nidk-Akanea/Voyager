using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// What the group adds to a wish while it works on it, all optional and saved apart from its text, its note and its type
/// (<see cref="WishDetails"/>).
/// </summary>
/// <param name="Position">Where it is; null when the group did not say, or when its type has no position.</param>
/// <param name="Timing">When and for how long; <see cref="WishTiming.None"/> for a type that has none.</param>
/// <param name="Links">The links to web pages.</param>
/// <remarks>Personal data: the text of a record would write the position.</remarks>
public sealed record WishExtras(GeoPoint? Position, WishTiming Timing, WishLinks Links)
{
    #region Fields

    /// <summary>What a new wish has: nothing.</summary>
    public static readonly WishExtras None = new(null, WishTiming.None, WishLinks.None);

    #endregion Fields

    #region Public Methods

    /// <summary>The name of the type, and nothing of what it holds.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(WishExtras);

    #endregion Public Methods
}
