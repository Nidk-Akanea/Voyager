using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Answers a question asked on a wish: any member of the group of its trip may, as long as the question is open. Sent
/// again, with the same identifier and the same text, it works as the first time.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="questions">Where their questions are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
/// <param name="clock">The clock of the server.</param>
public sealed class AnswerWishQuestion(
    IWishRepository wishes,
    IWishQuestionRepository questions,
    ITripRepository trips,
    IGroupMembership groups,
    IClock clock)
{
    #region Public Methods

    /// <summary>Answers the question.</summary>
    /// <param name="command">What the member typed.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, a missing identifier, a text missing or too long,
    /// <see cref="TripsErrors.NotBeingWorkedOn"/>, <see cref="TripsErrors.QuestionNotFound"/>,
    /// <see cref="TripsErrors.QuestionClosed"/> or <see cref="TripsErrors.IdAlreadyUsed"/>.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        var answer = WishAnswer.Create(command.Id, command.Caller, clock.GetCurrentInstant(), command.Text);
        return answer.IsFailure
            ? Result.Failure<Unit>(answer.Error)
            : await questions.ChangeAsync(
                command.Wish,
                standing => standing.Answer(command.Question, answer.Value),
                cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>What the member typed.</summary>
    /// <param name="Caller">The member, who becomes the author.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Question">The question.</param>
    /// <param name="Id">The identifier of the answer, created by the caller.</param>
    /// <param name="Text">The answer.</param>
    /// <remarks>
    /// Personal data: the text of a record would write what the member typed, in a log or in the message of a failed test.
    /// </remarks>
    public sealed record Command(UserId Caller, WishId Wish, WishQuestionId Question, WishAnswerId Id, string? Text)
    {
        /// <summary>The name of the type, and nothing of what it holds.</summary>
        /// <returns>The name of the type.</returns>
        public override string ToString() => $"{nameof(AnswerWishQuestion)}.{nameof(Command)}";
    }

    #endregion Types
}
