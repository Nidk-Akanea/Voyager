using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Changes the text of an answer to a question asked on a wish: only its author may, as long as the question is open. The
/// others are told that it was edited.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="questions">Where their questions are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class CorrectWishAnswer(
    IWishRepository wishes,
    IWishQuestionRepository questions,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Corrects the answer.</summary>
    /// <param name="command">Which answer and what its author typed.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, <see cref="TripsErrors.NotBeingWorkedOn"/>,
    /// <see cref="TripsErrors.QuestionNotFound"/>, <see cref="TripsErrors.AnswerNotFound"/>,
    /// <see cref="TripsErrors.NotTheAuthor"/>, <see cref="TripsErrors.QuestionClosed"/>, or a text missing or too long.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        return await questions.ChangeQuestionAsync(
            command.Wish,
            command.Question,
            question => question.CorrectAnswer(command.Answer, command.Caller, command.Text),
            cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which answer to correct, and its new text.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Question">The question.</param>
    /// <param name="Answer">The answer.</param>
    /// <param name="Text">Its new text.</param>
    /// <remarks>
    /// Personal data: the text of a record would write what the member typed, in a log or in the message of a failed test.
    /// </remarks>
    public sealed record Command(UserId Caller, WishId Wish, WishQuestionId Question, WishAnswerId Answer, string? Text)
    {
        /// <summary>The name of the type, and nothing of what it holds.</summary>
        /// <returns>The name of the type.</returns>
        public override string ToString() => $"{nameof(CorrectWishAnswer)}.{nameof(Command)}";
    }

    #endregion Types
}
