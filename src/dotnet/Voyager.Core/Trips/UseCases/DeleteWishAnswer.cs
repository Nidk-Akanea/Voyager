using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Deletes an answer to a question asked on a wish: only its author may, as long as the question is open.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="questions">Where their questions are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class DeleteWishAnswer(
    IWishRepository wishes,
    IWishQuestionRepository questions,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Deletes the answer.</summary>
    /// <param name="command">Which answer.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, <see cref="TripsErrors.NotBeingWorkedOn"/>,
    /// <see cref="TripsErrors.QuestionNotFound"/>, <see cref="TripsErrors.AnswerNotFound"/>,
    /// <see cref="TripsErrors.NotTheAuthor"/> or <see cref="TripsErrors.QuestionClosed"/>.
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
            question => question.DeleteAnswer(command.Answer, command.Caller),
            cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which answer to delete.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Question">The question.</param>
    /// <param name="Answer">The answer.</param>
    public sealed record Command(UserId Caller, WishId Wish, WishQuestionId Question, WishAnswerId Answer);

    #endregion Types
}
