using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// The wishes of a trip as the group works on them: one column for each status, ordered by what the members think.
/// </summary>
public static class WishBoard
{
    #region Fields

    /// <summary>
    /// The most wishes of a trip a member cannot do without, rejected ones apart: if everything is a must, nothing is.
    /// </summary>
    public const int MAXIMUM_MUST_HAVES = 3;

    /// <summary>
    /// The statuses of the wishes the group has not decided on: those a member without an opinion is awaited on.
    /// </summary>
    public static readonly IReadOnlyList<WishStatus> AwaitingOpinions = [WishStatus.New, WishStatus.ToWorkOn];

    private static readonly WishStatus[] _columns =
        [WishStatus.New, WishStatus.ToWorkOn, WishStatus.Selected, WishStatus.Rejected];

    #endregion Fields

    #region Public Methods

    /// <summary>
    /// Whether a member may give an opinion on a wish: always, except a <see cref="WishOpinionLevel.MustHave"/> past
    /// <see cref="MAXIMUM_MUST_HAVES"/>.
    /// </summary>
    /// <param name="wishes">The wishes of the trip.</param>
    /// <param name="wish">The wish the opinion is about, one of them.</param>
    /// <param name="opinion">The opinion.</param>
    /// <returns>True when the opinion is allowed.</returns>
    /// <remarks>
    /// A member may have more must-haves than the limit, when a rejected one comes back. They keep them all and may still
    /// change their comments.
    /// </remarks>
    public static bool Allows(IEnumerable<Wish> wishes, Wish wish, WishOpinion opinion)
    {
        ArgumentNullException.ThrowIfNull(wishes);
        ArgumentNullException.ThrowIfNull(wish);
        ArgumentNullException.ThrowIfNull(opinion);

        // Only a must-have that adds to the count is limited: a rejected wish does not count, and one that already is a
        // must-have for the member does not count twice.
        var member = opinion.MemberId;
        if (opinion.Level != WishOpinionLevel.MustHave
            || wish.Standing.Status == WishStatus.Rejected
            || IsMustHaveFor(wish, member))
        {
            return true;
        }

        var counted = wishes.Count(other => other.Standing.Status != WishStatus.Rejected && IsMustHaveFor(other, member));
        return counted < MAXIMUM_MUST_HAVES;
    }

    /// <summary>
    /// Puts the wishes of a trip in their columns.
    /// </summary>
    /// <param name="wishes">The wishes of one trip, in any order.</param>
    /// <param name="members">The members of its group.</param>
    /// <param name="agreementThreshold">The threshold of the trip (<see cref="Trip.AgreementThreshold"/>).</param>
    /// <returns>
    /// Every column, even empty, from new to rejected. In each, the highest score comes first and, for the same score,
    /// the oldest wish: the order is the same for all the members.
    /// </returns>
    public static IReadOnlyList<WishColumn> Arrange(
        IEnumerable<Wish> wishes,
        IReadOnlySet<UserId> members,
        int agreementThreshold)
    {
        ArgumentNullException.ThrowIfNull(wishes);
        ArgumentNullException.ThrowIfNull(members);
        var byStatus = wishes.ToLookup(wish => wish.Standing.Status);
        return
        [
            .. _columns.Select(status => new WishColumn(
                status,
                WishStanding.NextStatusesFrom(status),
                [
                    .. byStatus[status]
                        .OrderByDescending(wish => wish.Standing.Score)
                        .ThenBy(wish => wish.CreatedAt)
                        .ThenBy(wish => wish.Id.Value)
                        .Select(wish => new BoardWish(
                            wish,
                            wish.Standing.AgreementOf(members, agreementThreshold),
                            wish.Standing.MembersByAgreement(members))),
                ])),
        ];
    }

    #endregion Public Methods

    #region Private Methods

    private static bool IsMustHaveFor(Wish wish, UserId member) =>
        wish.Standing.OpinionOf(member)?.Level == WishOpinionLevel.MustHave;

    #endregion Private Methods
}
