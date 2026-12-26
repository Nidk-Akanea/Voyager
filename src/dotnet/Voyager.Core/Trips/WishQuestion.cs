using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// A question a member asks on a wish the group works on. The members answer it, then one of them closes it by writing
/// its conclusion: what the group keeps of it. It is immutable: each change makes another one, or says why it is refused.
/// </summary>
/// <remarks>
/// Whether the wish may have its questions changed at all is not known here: <see cref="WishStanding"/> checks it.
/// <para>
/// Personal data, like <see cref="WishAnswer"/>: this is not a record, whose text would show what the members wrote.
/// </para>
/// </remarks>
public sealed class WishQuestion
{
    #region Fields

    /// <summary>The most characters of a question.</summary>
    public const int MAXIMUM_TEXT_LENGTH = 200;

    /// <summary>The most characters of a conclusion.</summary>
    public const int MAXIMUM_CONCLUSION_LENGTH = 500;

    #endregion Fields

    #region Private Constructors

    private WishQuestion(
        WishQuestionId id,
        UserId authorId,
        Instant createdAt,
        string text,
        bool isEdited,
        bool isOpen,
        string? conclusion,
        IEnumerable<WishAnswer> answers)
    {
        Id = id;
        AuthorId = authorId;
        CreatedAt = createdAt;
        Text = text;
        IsEdited = isEdited;
        IsOpen = isOpen;
        Conclusion = conclusion;
        Answers = [.. answers.OrderBy(answer => answer.CreatedAt).ThenBy(answer => answer.Id.Value)];
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>The answers, in the order they were written.</summary>
    public IReadOnlyList<WishAnswer> Answers { get; }

    /// <summary>The member who asked it.</summary>
    public UserId AuthorId { get; }

    /// <summary>
    /// What the group keeps of a closed question. Once the question is open again, it is only where the next conclusion
    /// starts from. Null when it was never closed.
    /// </summary>
    public string? Conclusion { get; }

    /// <summary>When it was asked, before any correction.</summary>
    public Instant CreatedAt { get; }

    /// <summary>The identifier.</summary>
    public WishQuestionId Id { get; }

    /// <summary>Whether its author changed the text since: the other members are told.</summary>
    public bool IsEdited { get; }

    /// <summary>Whether the group still looks for the answer: it is then a concern (<see cref="WishConcern"/>).</summary>
    public bool IsOpen { get; }

    /// <summary>The question, on one line.</summary>
    public string Text { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>
    /// Makes the question a member asks: open, without answers.
    /// </summary>
    /// <param name="id">The identifier, created by the caller.</param>
    /// <param name="author">The member.</param>
    /// <param name="createdAt">When. Kept to the microsecond, as the storage does.</param>
    /// <param name="text">What they typed: 1 to 200 characters, on one line.</param>
    /// <returns>The question, its text cleaned; or why it is refused.</returns>
    public static Result<WishQuestion> Create(WishQuestionId id, UserId author, Instant createdAt, string? text)
    {
        if (id.Value == Guid.Empty)
        {
            return Result.Failure<WishQuestion>(TripsErrors.Invalid(TripsErrors.ID_FIELD, TripsErrors.REQUIRED));
        }

        var checkedText = Validate(text);
        return checkedText.IsFailure
            ? Result.Failure<WishQuestion>(checkedText.Error)
            : Result.Success(new WishQuestion(
                id,
                author,
                StoredInstant.From(createdAt),
                checkedText.Value!,
                isEdited: false,
                isOpen: true,
                conclusion: null,
                answers: []));
    }

    /// <summary>
    /// Rebuilds a question that was already checked, as the storage gives it back.
    /// </summary>
    /// <param name="id">The identifier.</param>
    /// <param name="author">The member who asked it.</param>
    /// <param name="createdAt">When it was asked.</param>
    /// <param name="text">The question.</param>
    /// <param name="isEdited">Whether it was corrected.</param>
    /// <param name="isOpen">Whether it is open.</param>
    /// <param name="conclusion">Its last conclusion; null for none.</param>
    /// <param name="answers">Its answers, in any order.</param>
    /// <returns>The question.</returns>
    public static WishQuestion Restore(
        WishQuestionId id,
        UserId author,
        Instant createdAt,
        string text,
        bool isEdited,
        bool isOpen,
        string? conclusion,
        IEnumerable<WishAnswer> answers) =>
        new(id, author, createdAt, text, isEdited, isOpen, conclusion, answers);

    /// <summary>Adds an answer. Sent again, the same answer changes nothing.</summary>
    /// <param name="answer">The answer, already checked.</param>
    /// <returns>
    /// The question with the answer; or <see cref="TripsErrors.IdAlreadyUsed"/> or
    /// <see cref="TripsErrors.QuestionClosed"/>.
    /// </returns>
    public Result<WishQuestion> Answer(WishAnswer answer)
    {
        ArgumentNullException.ThrowIfNull(answer);
        if (Answers.FirstOrDefault(other => other.Id == answer.Id) is { } existing)
        {
            return existing.AuthorId == answer.AuthorId && existing.Text == answer.Text
                ? Result.Success(this)
                : Result.Failure<WishQuestion>(TripsErrors.IdAlreadyUsed);
        }

        return IsOpen
            ? Result.Success(With(Answers.Append(answer)))
            : Result.Failure<WishQuestion>(TripsErrors.QuestionClosed);
    }

    /// <summary>
    /// Closes the question. Any member may. Sent again, the same conclusion changes nothing.
    /// </summary>
    /// <param name="conclusion">What the group keeps of it: 1 to 500 characters, on one line.</param>
    /// <returns>
    /// The question, closed; or why it is refused: a conclusion missing or too long, or
    /// <see cref="TripsErrors.QuestionClosed"/> when another member closed it with another one.
    /// </returns>
    public Result<WishQuestion> Close(string? conclusion)
    {
        var checkedConclusion = TextField.Validate(
            conclusion, TripsErrors.CONCLUSION_FIELD, MAXIMUM_CONCLUSION_LENGTH, required: true);
        if (checkedConclusion.IsFailure)
        {
            return Result.Failure<WishQuestion>(checkedConclusion.Error);
        }

        if (!IsOpen)
        {
            return checkedConclusion.Value == Conclusion
                ? Result.Success(this)
                : Result.Failure<WishQuestion>(TripsErrors.QuestionClosed);
        }

        return Result.Success(
            new WishQuestion(Id, AuthorId, CreatedAt, Text, IsEdited, isOpen: false, checkedConclusion.Value, Answers));
    }

    /// <summary>Changes the text of the question.</summary>
    /// <param name="member">The member who asks: only its author may.</param>
    /// <param name="text">What they typed.</param>
    /// <returns>
    /// The question, edited; this one when the text is the same; or why it is refused:
    /// <see cref="TripsErrors.NotTheAuthor"/>, <see cref="TripsErrors.QuestionClosed"/>, or a text missing or too long.
    /// </returns>
    public Result<WishQuestion> Correct(UserId member, string? text)
    {
        if (RefusalToChange(AuthorId, member) is { } refusal)
        {
            return Result.Failure<WishQuestion>(refusal);
        }

        var checkedText = Validate(text);
        if (checkedText.IsFailure)
        {
            return Result.Failure<WishQuestion>(checkedText.Error);
        }

        return Result.Success(
            checkedText.Value == Text
                ? this
                : new WishQuestion(
                    Id, AuthorId, CreatedAt, checkedText.Value!, isEdited: true, IsOpen, Conclusion, Answers));
    }

    /// <summary>Changes the text of an answer.</summary>
    /// <param name="id">The answer.</param>
    /// <param name="member">The member who asks: only the author of the answer may.</param>
    /// <param name="text">What they typed.</param>
    /// <returns>
    /// The question with the answer edited; this one when the text is the same; or why it is refused:
    /// <see cref="TripsErrors.AnswerNotFound"/>, <see cref="TripsErrors.NotTheAuthor"/>,
    /// <see cref="TripsErrors.QuestionClosed"/>, or a text missing or too long.
    /// </returns>
    public Result<WishQuestion> CorrectAnswer(WishAnswerId id, UserId member, string? text)
    {
        var answer = FindAnswerToChange(id, member);
        if (answer.IsFailure)
        {
            return Result.Failure<WishQuestion>(answer.Error);
        }

        var corrected = answer.Value.Correct(text);
        if (corrected.IsFailure)
        {
            return Result.Failure<WishQuestion>(corrected.Error);
        }

        return Result.Success(
            corrected.Value == answer.Value
                ? this
                : With(Answers.Select(other => other.Id == id ? corrected.Value : other)));
    }

    /// <summary>
    /// Whether a member may delete the question: its author, as long as no one answered it. An answered question is closed
    /// instead, and stays.
    /// </summary>
    /// <param name="member">The member who asks.</param>
    /// <returns>
    /// Nothing; or <see cref="TripsErrors.NotTheAuthor"/>, <see cref="TripsErrors.QuestionClosed"/> or
    /// <see cref="TripsErrors.QuestionAnswered"/>.
    /// </returns>
    public Result<Unit> CheckDeletion(UserId member) =>
        RefusalToChange(AuthorId, member) is { } refusal ? Result.Failure<Unit>(refusal)
        : Answers.Count > 0 ? Result.Failure<Unit>(TripsErrors.QuestionAnswered)
        : Result.Success();

    /// <summary>Deletes an answer.</summary>
    /// <param name="id">The answer.</param>
    /// <param name="member">The member who asks: only the author of the answer may.</param>
    /// <returns>
    /// The question without the answer; or <see cref="TripsErrors.AnswerNotFound"/>,
    /// <see cref="TripsErrors.NotTheAuthor"/> or <see cref="TripsErrors.QuestionClosed"/>.
    /// </returns>
    public Result<WishQuestion> DeleteAnswer(WishAnswerId id, UserId member)
    {
        var answer = FindAnswerToChange(id, member);
        return answer.IsFailure
            ? Result.Failure<WishQuestion>(answer.Error)
            : Result.Success(With(Answers.Where(other => other.Id != id)));
    }

    /// <summary>
    /// Opens the question again, with its answers. Any member may. Its conclusion stays, for the next one to start from.
    /// </summary>
    /// <returns>The question, open; this one when it already is.</returns>
    public WishQuestion Reopen() =>
        IsOpen ? this : new WishQuestion(Id, AuthorId, CreatedAt, Text, IsEdited, isOpen: true, Conclusion, Answers);

    #endregion Public Methods

    #region Private Methods

    private static Result<string?> Validate(string? text) =>
        TextField.Validate(text, TripsErrors.QUESTION_FIELD, MAXIMUM_TEXT_LENGTH, required: true);

    private Result<WishAnswer> FindAnswerToChange(WishAnswerId id, UserId member)
    {
        if (Answers.FirstOrDefault(answer => answer.Id == id) is not { } found)
        {
            return Result.Failure<WishAnswer>(TripsErrors.AnswerNotFound);
        }

        return RefusalToChange(found.AuthorId, member) is { } refusal
            ? Result.Failure<WishAnswer>(refusal)
            : Result.Success(found);
    }

    // No one changes what another member wrote, nor what the group read before it closed the question.
    private Error? RefusalToChange(UserId author, UserId member) =>
        author != member ? TripsErrors.NotTheAuthor
        : !IsOpen ? TripsErrors.QuestionClosed
        : null;

    private WishQuestion With(IEnumerable<WishAnswer> answers) =>
        new(Id, AuthorId, CreatedAt, Text, IsEdited, IsOpen, Conclusion, answers);

    #endregion Private Methods
}
