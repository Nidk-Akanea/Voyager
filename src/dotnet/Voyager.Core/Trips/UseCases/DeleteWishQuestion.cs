using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Deletes a question asked on a wish: only its author may, as long as no one answered it. An answered question is closed
/// instead.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="questions">Where their questions are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class DeleteWishQuestion(
    IWishRepository wishes,
    IWishQuestionRepository questions,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Deletes the question.</summary>
    /// <param name="command">Which question.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, <see cref="TripsErrors.NotBeingWorkedOn"/>,
    /// <see cref="TripsErrors.QuestionNotFound"/>, <see cref="TripsErrors.NotTheAuthor"/>,
    /// <see cref="TripsErrors.QuestionClosed"/> or <see cref="TripsErrors.QuestionAnswered"/>.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        return await questions.DeleteAsync(
            command.Wish,
            command.Question,
            standing =>
            {
                var question = standing.FindQuestionToChange(command.Question);
                return question.IsFailure
                    ? Result.Failure<Unit>(question.Error)
                    : question.Value.CheckDeletion(command.Caller);
            },
            cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which question to delete.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Question">The question.</param>
    public sealed record Command(UserId Caller, WishId Wish, WishQuestionId Question);

    #endregion Types
}
