using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// What a member answers to a question asked on a wish. Only its author corrects it or deletes it, as long as the
/// question is open (<see cref="WishQuestion"/>). It is immutable.
/// </summary>
/// <remarks>
/// Personal data: an answer may tell about the health, the budget or the family of a member. A record would write it as
/// text, in a log or in the message of a failed test: this is not one.
/// </remarks>
public sealed class WishAnswer
{
    #region Fields

    /// <summary>The most characters of an answer.</summary>
    public const int MAXIMUM_TEXT_LENGTH = 1000;

    #endregion Fields

    #region Private Constructors

    private WishAnswer(WishAnswerId id, UserId authorId, Instant createdAt, string text, bool isEdited)
    {
        Id = id;
        AuthorId = authorId;
        CreatedAt = createdAt;
        Text = text;
        IsEdited = isEdited;
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>The member who wrote it.</summary>
    public UserId AuthorId { get; }

    /// <summary>When it was written, before any correction.</summary>
    public Instant CreatedAt { get; }

    /// <summary>The identifier.</summary>
    public WishAnswerId Id { get; }

    /// <summary>Whether its author changed the text since: the other members are told.</summary>
    public bool IsEdited { get; }

    /// <summary>The text, which may have several lines.</summary>
    public string Text { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>
    /// Makes the answer of a member.
    /// </summary>
    /// <param name="id">The identifier, created by the caller.</param>
    /// <param name="author">The member.</param>
    /// <param name="createdAt">When. Kept to the microsecond, as the storage does.</param>
    /// <param name="text">What they typed: 1 to 1,000 characters, line breaks kept.</param>
    /// <returns>The answer, its text cleaned; or why it is refused.</returns>
    public static Result<WishAnswer> Create(WishAnswerId id, UserId author, Instant createdAt, string? text)
    {
        if (id.Value == Guid.Empty)
        {
            return Result.Failure<WishAnswer>(TripsErrors.Invalid(TripsErrors.ID_FIELD, TripsErrors.REQUIRED));
        }

        var checkedText = Validate(text);
        return checkedText.IsFailure
            ? Result.Failure<WishAnswer>(checkedText.Error)
            : Result.Success(
                new WishAnswer(id, author, StoredInstant.From(createdAt), checkedText.Value!, isEdited: false));
    }

    /// <summary>
    /// Rebuilds an answer that was already checked, as the storage gives it back.
    /// </summary>
    /// <param name="id">The identifier.</param>
    /// <param name="author">The member who wrote it.</param>
    /// <param name="createdAt">When it was written.</param>
    /// <param name="text">The text.</param>
    /// <param name="isEdited">Whether it was corrected.</param>
    /// <returns>The answer.</returns>
    public static WishAnswer Restore(WishAnswerId id, UserId author, Instant createdAt, string text, bool isEdited) =>
        new(id, author, createdAt, text, isEdited);

    /// <summary>Changes the text.</summary>
    /// <param name="text">What the author typed.</param>
    /// <returns>The answer, edited; this one when the text is the same; or why the text is refused.</returns>
    public Result<WishAnswer> Correct(string? text)
    {
        var checkedText = Validate(text);
        if (checkedText.IsFailure)
        {
            return Result.Failure<WishAnswer>(checkedText.Error);
        }

        return Result.Success(
            checkedText.Value == Text
                ? this
                : new WishAnswer(Id, AuthorId, CreatedAt, checkedText.Value!, isEdited: true));
    }

    #endregion Public Methods

    #region Private Methods

    private static Result<string?> Validate(string? text) =>
        TextField.Validate(text, TripsErrors.ANSWER_FIELD, MAXIMUM_TEXT_LENGTH, required: true, keepLineBreaks: true);

    #endregion Private Methods
}
