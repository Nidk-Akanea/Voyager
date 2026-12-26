using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Closes a question asked on a wish by writing its conclusion, what the group keeps of it: any member of the group of
/// its trip may. The question is no longer a concern (<see cref="WishStanding.Concerns"/>).
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="questions">Where their questions are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class CloseWishQuestion(
    IWishRepository wishes,
    IWishQuestionRepository questions,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Closes the question.</summary>
    /// <param name="command">Which question and its conclusion.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, <see cref="TripsErrors.NotBeingWorkedOn"/>,
    /// <see cref="TripsErrors.QuestionNotFound"/>, a conclusion missing or too long, or
    /// <see cref="TripsErrors.QuestionClosed"/> when another member closed it with another conclusion.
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
            question => question.Close(command.Conclusion),
            cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which question to close, and its conclusion.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Question">The question.</param>
    /// <param name="Conclusion">What the group keeps of it.</param>
    /// <remarks>
    /// Personal data: the text of a record would write what the member typed, in a log or in the message of a failed test.
    /// </remarks>
    public sealed record Command(UserId Caller, WishId Wish, WishQuestionId Question, string? Conclusion)
    {
        /// <summary>The name of the type, and nothing of what it holds.</summary>
        /// <returns>The name of the type.</returns>
        public override string ToString() => $"{nameof(CloseWishQuestion)}.{nameof(Command)}";
    }

    #endregion Types
}
