namespace Voyager.Core.Trips;

/// <summary>
/// What a member thinks of a wish, from the least to the most wanted.
/// The numbers are what the storage keeps: never renumber, only add. The points are apart (<see cref="WishOpinion.Points"/>).
/// </summary>
public enum WishOpinionLevel
{
    /// <summary>The member does not feel like it.</summary>
    NotForMe = 0,

    /// <summary>The member agrees on a condition, which the comment says.</summary>
    YesBut = 1,

    /// <summary>The member agrees, no more.</summary>
    FineByMe = 2,

    /// <summary>The member really wants it.</summary>
    LoveIt = 3,

    /// <summary>
    /// Without it, the trip loses its point for the member. Limited (<see cref="WishBoard.MAXIMUM_MUST_HAVES"/>).
    /// </summary>
    MustHave = 4,
}
