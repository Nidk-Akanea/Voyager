using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Opens again a question asked on a wish, with its answers: any member of the group of its trip may. Its conclusion
/// stays, for the next one to start from.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="questions">Where their questions are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class ReopenWishQuestion(
    IWishRepository wishes,
    IWishQuestionRepository questions,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Opens the question again.</summary>
    /// <param name="command">Which question.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing, also when it is already open; or why it is refused: wish not found,
    /// <see cref="TripsErrors.NotBeingWorkedOn"/> or <see cref="TripsErrors.QuestionNotFound"/>.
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
            question => Result.Success(question.Reopen()),
            cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which question to open again.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Question">The question.</param>
    public sealed record Command(UserId Caller, WishId Wish, WishQuestionId Question);

    #endregion Types
}
