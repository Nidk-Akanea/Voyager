using System.Diagnostics;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// The opinion of a member on a wish, one for each member. Only that member gives it, changes it and withdraws it.
/// </summary>
/// <remarks>
/// Personal data: a comment may tell about the health or the budget of the member. A record would write it as text, in a
/// log or in the message of a failed test: this is not one.
/// </remarks>
public sealed class WishOpinion
{
    #region Fields

    /// <summary>The most characters of a comment.</summary>
    public const int MAXIMUM_COMMENT_LENGTH = 200;

    #endregion Fields

    #region Private Constructors

    private WishOpinion(UserId memberId, WishOpinionLevel level, string? comment)
    {
        MemberId = memberId;
        Level = level;
        Comment = comment;
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>
    /// The comment: the condition of a <see cref="WishOpinionLevel.YesBut"/>, which always has one, or the reason of
    /// another opinion. Null when there is none.
    /// </summary>
    public string? Comment { get; }

    /// <summary>
    /// Whether the member agrees with the wish. A "yes, but" does not, as long as its condition holds.
    /// </summary>
    public bool IsAgreement =>
        Level is WishOpinionLevel.MustHave or WishOpinionLevel.LoveIt or WishOpinionLevel.FineByMe;

    /// <summary>What the member thinks.</summary>
    public WishOpinionLevel Level { get; }

    /// <summary>The member.</summary>
    public UserId MemberId { get; }

    /// <summary>What the opinion adds to the score of the wish.</summary>
    public int Points => Level switch
    {
        WishOpinionLevel.MustHave => 4,
        WishOpinionLevel.LoveIt => 3,
        WishOpinionLevel.FineByMe => 2,
        WishOpinionLevel.YesBut => 1,
        WishOpinionLevel.NotForMe => 0,
        _ => throw new UnreachableException($"No points for the opinion {Level}."),
    };

    #endregion Properties

    #region Public Methods

    /// <summary>
    /// Makes the opinion a member gives.
    /// </summary>
    /// <param name="memberId">The member.</param>
    /// <param name="level">What they think.</param>
    /// <param name="comment">
    /// What they typed: on one line, 200 characters at most, required for a <see cref="WishOpinionLevel.YesBut"/>.
    /// </param>
    /// <returns>The opinion, its comment cleaned; or why it is refused.</returns>
    public static Result<WishOpinion> Create(UserId memberId, WishOpinionLevel level, string? comment)
    {
        if (!Enum.IsDefined(level))
        {
            return Result.Failure<WishOpinion>(TripsErrors.Invalid(TripsErrors.OPINION_FIELD, TripsErrors.MALFORMED));
        }

        var checkedComment = TextField.Validate(
            comment, TripsErrors.COMMENT_FIELD, MAXIMUM_COMMENT_LENGTH, required: level == WishOpinionLevel.YesBut);
        return checkedComment.IsFailure
            ? Result.Failure<WishOpinion>(checkedComment.Error)
            : Result.Success(new WishOpinion(memberId, level, checkedComment.Value));
    }

    /// <summary>
    /// Rebuilds an opinion that was already checked, as the storage gives it back.
    /// </summary>
    /// <param name="memberId">The member.</param>
    /// <param name="level">What they think.</param>
    /// <param name="comment">The comment; null for none.</param>
    /// <returns>The opinion.</returns>
    public static WishOpinion Restore(UserId memberId, WishOpinionLevel level, string? comment) =>
        new(memberId, level, comment);

    #endregion Public Methods
}
