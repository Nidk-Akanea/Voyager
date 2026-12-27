namespace Voyager.Core.Trips;

/// <summary>
/// Where a concern about a wish comes from.
/// </summary>
public enum WishConcernKind
{
    /// <summary>An open question: closing it settles the concern.</summary>
    Question,

    /// <summary>
    /// The condition of a <see cref="WishOpinionLevel.YesBut"/>: only its member settles it, by changing their opinion.
    /// </summary>
    Condition,
}
