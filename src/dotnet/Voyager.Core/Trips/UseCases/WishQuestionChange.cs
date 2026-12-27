using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// What the changes of a question asked on a wish have in common: it is there, and the group works on the wish.
/// </summary>
internal static class WishQuestionChange
{
    #region Public Methods

    /// <summary>
    /// Changes a question, once it is found.
    /// </summary>
    /// <param name="questions">Where the questions are kept.</param>
    /// <param name="wish">The wish.</param>
    /// <param name="id">The question.</param>
    /// <param name="change">Gives the question as it must be, or why it is refused.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing; or <see cref="TripsErrors.NotBeingWorkedOn"/>, <see cref="TripsErrors.QuestionNotFound"/>, or what the
    /// change or the storage refuses.
    /// </returns>
    public static Task<Result<Unit>> ChangeQuestionAsync(
        this IWishQuestionRepository questions,
        WishId wish,
        WishQuestionId id,
        Func<WishQuestion, Result<WishQuestion>> change,
        CancellationToken cancellationToken) =>
        questions.ChangeAsync(
            wish,
            standing =>
            {
                var question = standing.FindQuestionToChange(id);
                return question.IsFailure ? question : change(question.Value);
            },
            cancellationToken);

    #endregion Public Methods
}
