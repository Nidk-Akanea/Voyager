using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// Where the group stands about a wish: its status, which a member chooses, and the opinions of the members. The
/// opinions inform the group and never change the status by themselves.
/// </summary>
public sealed class WishStanding
{
    #region Constructors

    /// <summary>
    /// Makes the standing of a wish.
    /// </summary>
    /// <param name="status">The status.</param>
    /// <param name="opinions">The opinions, one at most for each member, in any order.</param>
    public WishStanding(WishStatus status, IEnumerable<WishOpinion> opinions)
    {
        Status = status;
        Opinions = [.. opinions.OrderByDescending(opinion => opinion.Points).ThenBy(opinion => opinion.MemberId.Value)];
    }

    #endregion Constructors

    #region Properties

    /// <summary>The standing of a wish just noted: new, without opinions.</summary>
    public static WishStanding Initial { get; } = new(WishStatus.New, []);

    /// <summary>Whether a member cannot do without the wish.</summary>
    public bool IsMustHave => Opinions.Any(opinion => opinion.Level == WishOpinionLevel.MustHave);

    /// <summary>The opinions, the most favorable first, always in the same order.</summary>
    public IReadOnlyList<WishOpinion> Opinions { get; }

    /// <summary>The sum of the points of the opinions; 0 without any.</summary>
    public int Score => Opinions.Sum(opinion => opinion.Points);

    /// <summary>The status.</summary>
    public WishStatus Status { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>
    /// Whether a member must confirm this change of status: rejecting what someone cannot do without. The group talks
    /// about it first.
    /// </summary>
    /// <param name="next">The status asked for.</param>
    /// <returns>True when the change needs to be confirmed.</returns>
    public bool NeedsConfirmation(WishStatus next) =>
        next == WishStatus.Rejected && Status != WishStatus.Rejected && IsMustHave;

    /// <summary>The opinion of a member.</summary>
    /// <param name="member">The member.</param>
    /// <returns>The opinion, or null when they gave none.</returns>
    public WishOpinion? OpinionOf(UserId member) => Opinions.FirstOrDefault(opinion => opinion.MemberId == member);

    #endregion Public Methods
}
