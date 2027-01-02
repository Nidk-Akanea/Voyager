using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// Where the group stands about a wish: its status, which a member chooses, the opinions of the members and the
/// questions they ask. The opinions and the questions inform the group and never change the status by themselves.
/// </summary>
public sealed class WishStanding
{
    #region Constructors

    /// <summary>
    /// Makes the standing of a wish.
    /// </summary>
    /// <param name="status">The status.</param>
    /// <param name="opinions">The opinions, one at most for each member, in any order.</param>
    /// <param name="questions">The questions, in any order.</param>
    public WishStanding(WishStatus status, IEnumerable<WishOpinion> opinions, IEnumerable<WishQuestion> questions)
    {
        Status = status;
        Opinions = [.. opinions.OrderByDescending(opinion => opinion.Points).ThenBy(opinion => opinion.MemberId.Value)];
        Questions =
        [
            .. questions
                .OrderByDescending(question => question.IsOpen)
                .ThenBy(question => question.CreatedAt)
                .ThenBy(question => question.Id.Value),
        ];
    }

    #endregion Constructors

    #region Properties

    /// <summary>The standing of a wish just noted: new, without opinions nor questions.</summary>
    public static WishStanding Initial { get; } = new(WishStatus.New, [], []);

    /// <summary>
    /// What still holds the group back from deciding: the open questions, then the conditions of the members who say
    /// "yes, but". It informs the group, which may decide all the same.
    /// </summary>
    public IReadOnlyList<WishConcern> Concerns =>
    [
        .. Questions
            .Where(question => question.IsOpen)
            .Select(question => new WishConcern(WishConcernKind.Question, question.AuthorId, question.Text)),
        .. Opinions
            .Where(opinion => opinion.Level == WishOpinionLevel.YesBut)
            .Select(opinion =>
                new WishConcern(WishConcernKind.Condition, opinion.MemberId, opinion.Comment ?? string.Empty)),
    ];

    /// <summary>Whether a member cannot do without the wish.</summary>
    public bool IsMustHave => Opinions.Any(opinion => opinion.Level == WishOpinionLevel.MustHave);

    /// <summary>The statuses the wish can take from the one it has, in the order of the board.</summary>
    public IReadOnlyList<WishStatus> NextStatuses => NextStatusesFrom(Status);

    /// <summary>The opinions, the most favorable first, always in the same order.</summary>
    public IReadOnlyList<WishOpinion> Opinions { get; }

    /// <summary>The questions: those still open first, then the closed ones; in each, the oldest first.</summary>
    public IReadOnlyList<WishQuestion> Questions { get; }

    /// <summary>The sum of the points of the opinions; 0 without any.</summary>
    public int Score => Opinions.Sum(opinion => opinion.Points);

    /// <summary>The status.</summary>
    public WishStatus Status { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>
    /// The path of the wishes: the statuses that follow another. A wish is worked on before the group selects or rejects
    /// it, and goes back there when the group changes its mind.
    /// </summary>
    /// <param name="status">The status a wish has.</param>
    /// <returns>Those it can take, in the order of the board.</returns>
    public static IReadOnlyList<WishStatus> NextStatusesFrom(WishStatus status) =>
        status == WishStatus.ToWorkOn ? [WishStatus.Selected, WishStatus.Rejected] : [WishStatus.ToWorkOn];

    /// <summary>
    /// How far the group agrees on the wish. Only its present members count: neither the opinion of one who left, nor
    /// the travelers who are not members.
    /// </summary>
    /// <param name="members">The members of the group.</param>
    /// <param name="threshold">The threshold of the trip (<see cref="Trip.AgreementThreshold"/>).</param>
    /// <returns>How many agree, among how many.</returns>
    public WishAgreement AgreementOf(IReadOnlySet<UserId> members, int threshold)
    {
        ArgumentNullException.ThrowIfNull(members);
        var agreeing = Opinions.Count(opinion => opinion.IsAgreement && members.Contains(opinion.MemberId));
        return new WishAgreement(agreeing, members.Count, threshold);
    }

    /// <summary>
    /// Where each member of the group stands on the wish.
    /// </summary>
    /// <param name="members">The members of the group.</param>
    /// <returns>
    /// All of them, always in the same order: those who agree, then those with another opinion, then those without any.
    /// </returns>
    public IReadOnlyList<MemberAgreement> MembersByAgreement(IReadOnlySet<UserId> members)
    {
        ArgumentNullException.ThrowIfNull(members);

        // The most favorable opinions are the first ones.
        var withOpinion = Opinions.Where(opinion => members.Contains(opinion.MemberId)).ToList();
        return
        [
            .. withOpinion.Select(opinion => new MemberAgreement(opinion.MemberId, opinion.IsAgreement)),
            .. members
                .Except(withOpinion.Select(opinion => opinion.MemberId))
                .OrderBy(member => member.Value)
                .Select(member => new MemberAgreement(member, Agrees: false)),
        ];
    }

    /// <summary>
    /// Adds an answer to a question, which only changes while the group works on the wish. Sent again, the same answer
    /// changes nothing, wherever the wish was moved since: only the reply to the first sending was lost.
    /// </summary>
    /// <param name="id">The question.</param>
    /// <param name="answer">The answer, already checked.</param>
    /// <returns>
    /// The question with the answer; or <see cref="TripsErrors.NotBeingWorkedOn"/>,
    /// <see cref="TripsErrors.QuestionNotFound"/>, <see cref="TripsErrors.QuestionClosed"/> or
    /// <see cref="TripsErrors.IdAlreadyUsed"/>.
    /// </returns>
    public Result<WishQuestion> Answer(WishQuestionId id, WishAnswer answer)
    {
        ArgumentNullException.ThrowIfNull(answer);
        var question = Questions.FirstOrDefault(other => other.Id == id);
        if (question is null || !question.Answers.Any(other => other.Id == answer.Id))
        {
            var found = FindQuestionToChange(id);
            if (found.IsFailure)
            {
                return found;
            }

            question = found.Value;
        }

        return question.Answer(answer);
    }

    /// <summary>
    /// Adds a question, which only a wish the group works on can have. Sent again, the same question changes nothing,
    /// wherever the wish was moved since: only the reply to the first sending was lost.
    /// </summary>
    /// <param name="question">The question, already checked.</param>
    /// <returns>
    /// The question to keep; or <see cref="TripsErrors.NotBeingWorkedOn"/> or <see cref="TripsErrors.IdAlreadyUsed"/>.
    /// </returns>
    public Result<WishQuestion> Ask(WishQuestion question)
    {
        ArgumentNullException.ThrowIfNull(question);
        if (Questions.FirstOrDefault(other => other.Id == question.Id) is { } existing)
        {
            return existing.AuthorId == question.AuthorId && existing.Text == question.Text
                ? Result.Success(existing)
                : Result.Failure<WishQuestion>(TripsErrors.IdAlreadyUsed);
        }

        return Status == WishStatus.ToWorkOn
            ? Result.Success(question)
            : Result.Failure<WishQuestion>(TripsErrors.NotBeingWorkedOn);
    }

    /// <summary>
    /// Whether the wish can take this status: one that follows its own, or its own again, which changes nothing.
    /// </summary>
    /// <param name="next">The status asked for.</param>
    /// <returns>True when the change is on the path, or changes nothing.</returns>
    public bool CanBecome(WishStatus next) => next == Status || NextStatuses.Contains(next);

    /// <summary>
    /// Finds a question to change, itself or its answers: only while the group works on the wish. After that, the
    /// questions are what the group remembers.
    /// </summary>
    /// <param name="id">The question.</param>
    /// <returns>
    /// The question; or <see cref="TripsErrors.NotBeingWorkedOn"/> or <see cref="TripsErrors.QuestionNotFound"/>.
    /// </returns>
    public Result<WishQuestion> FindQuestionToChange(WishQuestionId id)
    {
        if (Status != WishStatus.ToWorkOn)
        {
            return Result.Failure<WishQuestion>(TripsErrors.NotBeingWorkedOn);
        }

        return Questions.FirstOrDefault(question => question.Id == id) is { } found
            ? Result.Success(found)
            : Result.Failure<WishQuestion>(TripsErrors.QuestionNotFound);
    }

    /// <summary>The opinion of a member.</summary>
    /// <param name="member">The member.</param>
    /// <returns>The opinion, or null when they gave none.</returns>
    public WishOpinion? OpinionOf(UserId member) => Opinions.FirstOrDefault(opinion => opinion.MemberId == member);

    #endregion Public Methods
}
