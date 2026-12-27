using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// Where the questions asked on the wishes are kept, with their answers. <see cref="IWishRepository"/> gives them back
/// with the standing of each wish.
/// </summary>
/// <remarks>
/// The same promises as <see cref="IWishBoardRepository"/>: the changes of the wishes of one trip, those of the three
/// ports together, are applied one after the other. The rules are those of the core, which each method is given and runs
/// on the standing as the previous change left it: a question cannot be closed and answered at the same time. Deleting a
/// wish deletes its questions and their answers.
/// </remarks>
public interface IWishQuestionRepository
{
    /// <summary>
    /// Changes a question of a wish, or adds it, as a single change.
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="change">
    /// Gives the question as it must be, with its answers, from the standing of the wish; or why it is refused. It may
    /// run without its result being kept: it does nothing else. An answer it does not change is given back as it is.
    /// </param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once the question is kept; else, with nothing written, the refusal of the change,
    /// <see cref="TripsErrors.WishNotFound"/> when the wish is gone, or <see cref="TripsErrors.IdAlreadyUsed"/> when the
    /// identifier of the question or of an answer is that of another wish or question.
    /// </returns>
    Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishStanding, Result<WishQuestion>> change,
        CancellationToken cancellationToken);

    /// <summary>
    /// Deletes a question of a wish, with its answers, as a single change.
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="question">The question.</param>
    /// <param name="check">Says, from the standing of the wish, whether the question may be deleted; or why not.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once the question is deleted; else, with nothing written, the refusal of the check, or
    /// <see cref="TripsErrors.WishNotFound"/> when the wish is gone.
    /// </returns>
    Task<Result<Unit>> DeleteAsync(
        WishId wish,
        WishQuestionId question,
        Func<WishStanding, Result<Unit>> check,
        CancellationToken cancellationToken);
}
