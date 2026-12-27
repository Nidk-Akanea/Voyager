using Microsoft.EntityFrameworkCore;

using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The questions asked on the wishes and their answers, kept in PostgreSQL. Their changes wait for those of the other
/// repositories of the wishes on the same trip (<see cref="WishTable"/>): the rules of the core run on what is really
/// there.
/// </summary>
/// <param name="database">The database of the request.</param>
public sealed class WishQuestionRepository(VoyagerDbContext database) : IWishQuestionRepository
{
    #region Fields

    private readonly WishTable _table = new(database);

    #endregion Fields

    #region Public Methods

    /// <inheritdoc />
    public async Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishStanding, Result<WishQuestion>> change,
        CancellationToken cancellationToken)
    {
        // Stays so when the wish is gone: the change below then never runs.
        var outcome = Result.Failure<Unit>(TripsErrors.WishNotFound);
        await _table.ChangeAsync(
            wish,
            async found =>
            {
                var changed = change(found.Standing);
                outcome = changed.IsFailure
                    ? Result.Failure<Unit>(changed.Error)
                    : await WriteAsync(found, changed.Value, cancellationToken);
                return outcome.IsSuccess;
            },
            cancellationToken);
        return outcome;
    }

    /// <inheritdoc />
    public async Task<Result<Unit>> DeleteAsync(
        WishId wish,
        WishQuestionId question,
        Func<WishStanding, Result<Unit>> check,
        CancellationToken cancellationToken)
    {
        var outcome = Result.Failure<Unit>(TripsErrors.WishNotFound);
        await _table.ChangeAsync(
            wish,
            async found =>
            {
                outcome = check(found.Standing);
                if (outcome.IsSuccess)
                {
                    await database.WishQuestions
                        .Where(row => row.Id == question.Value && row.WishId == wish.Value)
                        .ExecuteDeleteAsync(cancellationToken);
                }

                return outcome.IsSuccess;
            },
            cancellationToken);
        return outcome;
    }

    #endregion Public Methods

    #region Private Methods

    // Writes what differs from what is there. Plain SQL, since EF Core has no upsert. An identifier that belongs to
    // another wish or question changes no row: whoever has it, the database settles it, even at the same time.
    private async Task<Result<Unit>> WriteAsync(Wish wish, WishQuestion question, CancellationToken cancellationToken)
    {
        var before = wish.Standing.Questions.FirstOrDefault(other => other.Id == question.Id);
        if (ReferenceEquals(before, question))
        {
            return Result.Success();
        }

        var written = await database.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO wish_questions (id, wish_id, author_id, created_at, text, is_edited, is_open, conclusion)
            VALUES (
                {question.Id.Value}, {wish.Id.Value}, {question.AuthorId.Value}, {question.CreatedAt.ToDateTimeOffset()},
                {question.Text}, {question.IsEdited}, {question.IsOpen}, {question.Conclusion})
            ON CONFLICT (id) DO UPDATE
                SET text = EXCLUDED.text, is_edited = EXCLUDED.is_edited,
                    is_open = EXCLUDED.is_open, conclusion = EXCLUDED.conclusion
                WHERE wish_questions.wish_id = EXCLUDED.wish_id
            """,
            cancellationToken);
        if (written == 0)
        {
            return Result.Failure<Unit>(TripsErrors.IdAlreadyUsed);
        }

        var kept = question.Answers.Select(answer => answer.Id.Value).ToList();
        await database.WishAnswers
            .Where(row => row.QuestionId == question.Id.Value && !kept.Contains(row.Id))
            .ExecuteDeleteAsync(cancellationToken);

        foreach (var answer in question.Answers.Except(before?.Answers ?? []))
        {
            var answerWritten = await database.Database.ExecuteSqlAsync(
                $"""
                INSERT INTO wish_answers (id, question_id, author_id, created_at, text, is_edited)
                VALUES (
                    {answer.Id.Value}, {question.Id.Value}, {answer.AuthorId.Value},
                    {answer.CreatedAt.ToDateTimeOffset()}, {answer.Text}, {answer.IsEdited})
                ON CONFLICT (id) DO UPDATE
                    SET text = EXCLUDED.text, is_edited = EXCLUDED.is_edited
                    WHERE wish_answers.question_id = EXCLUDED.question_id
                """,
                cancellationToken);
            if (answerWritten == 0)
            {
                return Result.Failure<Unit>(TripsErrors.IdAlreadyUsed);
            }
        }

        return Result.Success();
    }

    #endregion Private Methods
}
