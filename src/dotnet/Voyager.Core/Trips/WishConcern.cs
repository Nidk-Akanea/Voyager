using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// What still holds the group back from deciding on a wish: an open question, or the condition of a member.
/// </summary>
/// <param name="kind">Where it comes from.</param>
/// <param name="memberId">The member who asked the question or set the condition.</param>
/// <param name="text">The question or the condition.</param>
/// <remarks>Personal data, like what it comes from: this is not a record, whose text would show it.</remarks>
public sealed class WishConcern(WishConcernKind kind, UserId memberId, string text)
{
    #region Properties

    /// <summary>Where it comes from.</summary>
    public WishConcernKind Kind { get; } = kind;

    /// <summary>The member who asked the question or set the condition.</summary>
    public UserId MemberId { get; } = memberId;

    /// <summary>The question or the condition.</summary>
    public string Text { get; } = text;

    #endregion Properties
}
