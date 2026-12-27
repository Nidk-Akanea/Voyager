using System.Data.Common;

using AwesomeAssertions;

using Microsoft.EntityFrameworkCore.Diagnostics;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Contracts;
using Voyager.Core.Trips;
using Voyager.Persistence.Tests.Support;
using Voyager.Persistence.Trips;

namespace Voyager.Persistence.Tests.Trips;

/// <summary>
/// Real races between members on the questions of a wish: the rules of the core run one after the other, on what the
/// previous change left. The fake of the core cannot show it.
/// </summary>
[TestClass]
public sealed class WishQuestionRepositoryConcurrencyTests
{
    private const int ATTEMPTS = 20;

    private static readonly Instant _now = Instant.FromUtc(2026, 12, 26, 9, 0);

    private static TestDatabase _database = null!;

    private readonly UserId _me = UserId.New();
    private readonly UserId _memberB = UserId.New();

    [ClassCleanup]
    public static async Task CleanupAsync() => await _database.DisposeAsync();

    [ClassInitialize]
    public static async Task InitializeAsync(TestContext context)
    {
        ArgumentNullException.ThrowIfNull(context);

        _database = await TestDatabase.CreateAsync();
    }

    [TestMethod]
    public async Task Answers_OfTwoMembersAtTheSameTime_AreBothKept()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var (wish, question) = await AskAsync();

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                async () => (await ChangeAsync(wish, question, asked => asked.Answer(Answer(_me)))).IsSuccess,
                async () => (await ChangeAsync(wish, question, asked => asked.Answer(Answer(_memberB)))).IsSuccess);

            results.Should().OnlyContain(done => done);
            (await FindAsync(wish)).Answers.Should().HaveCount(2, $"attempt {attempt}: no answer erases another");
        }
    }

    [TestMethod]
    public async Task Close_ByTwoMembersAtTheSameTime_KeepsOneConclusion()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var (wish, question) = await AskAsync();

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                async () => (await ChangeAsync(wish, question, asked => asked.Close("Yes"))).IsSuccess,
                async () => (await ChangeAsync(wish, question, asked => asked.Close("No"))).IsSuccess);

            results.Should().ContainSingle(done => done, $"attempt {attempt}: the second one finds it closed");
            (await FindAsync(wish)).Conclusion.Should().Be(results[0] ? "Yes" : "No");
        }
    }

    [TestMethod]
    public async Task AnswerAndDecision_AtTheSameTime_NeverChangeAQuestionOfADecidedWish()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var (wish, question) = await AskAsync();
            var refused = false;

            await TestDatabaseSeeding.RunTogetherAsync(
                async () =>
                {
                    var result = await ChangeAsync(wish, question, asked => asked.Answer(Answer(_me)));
                    refused = result.IsFailure && result.Error == TripsErrors.NotBeingWorkedOn;
                    return result.IsSuccess;
                },
                () => _database.WishBoard.ChangeStatusAsync(wish, WishStatus.Selected, confirmed: true, CancellationToken.None));

            (await FindAsync(wish)).Answers.Should().HaveCount(refused ? 0 : 1, $"attempt {attempt}");
        }
    }

    [TestMethod]
    public async Task DeleteAndAnswer_AtTheSameTime_NeverLoseAnAnswer()
    {
        for (var attempt = 0; attempt < ATTEMPTS; attempt++)
        {
            var (wish, question) = await AskAsync();

            var results = await TestDatabaseSeeding.RunTogetherAsync(
                async () => (await _database.WishQuestions.DeleteAsync(
                    wish,
                    question,
                    standing => standing.FindQuestionToChange(question).Value.CheckDeletion(_me),
                    CancellationToken.None)).IsSuccess,
                async () => (await ChangeAsync(wish, question, asked => asked.Answer(Answer(_memberB)))).IsSuccess);

            results.Should().ContainSingle(done => done, $"attempt {attempt}: the second one finds what the first one did");
            var questions = (await _database.Wishes.FindAsync(wish, CancellationToken.None))!.Standing.Questions;
            questions.Should().HaveCount(results[0] ? 0 : 1);
        }
    }

    [TestMethod]
    public async Task Find_QuestionAnsweredBetweenItsQueries_ShowsASingleMoment()
    {
        var (wish, question) = await AskAsync();
        var otherMember = new AfterFirstQuery(
            () => ChangeAsync(wish, question, asked => asked.Answer(Answer(_memberB))));
        await using var context = _database.CreateContext(otherMember);

        var found = await new WishRepository(context).FindAsync(wish, CancellationToken.None);

        otherMember.HasRun.Should().BeTrue();
        found!.Standing.Questions.Single().Answers.Should().BeEmpty("the wish was read before the answer");
        (await FindAsync(wish)).Answers.Should().ContainSingle();
    }

    private static Task<Result<Unit>> ChangeAsync(
        WishId wish,
        WishQuestionId question,
        Func<WishQuestion, Result<WishQuestion>> change) =>
        _database.WishQuestions.ChangeAsync(
            wish,
            standing =>
            {
                var found = standing.FindQuestionToChange(question);
                return found.IsFailure ? found : change(found.Value);
            },
            CancellationToken.None);

    private static async Task<WishQuestion> FindAsync(WishId wish) =>
        (await _database.Wishes.FindAsync(wish, CancellationToken.None))!.Standing.Questions.Single();

    private static WishAnswer Answer(UserId author) => WishAnswer.Create(WishAnswerId.New(), author, _now, "Yes").Value;

    private async Task<(WishId Wish, WishQuestionId Question)> AskAsync()
    {
        var trip = (await _database.SeedAsync(new TripBuilder().Build())).Id;
        var wish = Wish.Create(WishId.New(), trip, _me, _now, new WishDetails("Kayak", null, WishKind.Activity)).Value;
        await _database.Wishes.TryAddAsync(wish, CancellationToken.None);
        await _database.WishBoard.ChangeStatusAsync(wish.Id, WishStatus.ToWorkOn, confirmed: false, CancellationToken.None);
        var question = WishQuestion.Create(WishQuestionId.New(), _me, _now, "Open in August?").Value;
        (await _database.WishQuestions.ChangeAsync(wish.Id, standing => standing.Ask(question), CancellationToken.None))
            .IsSuccess.Should().BeTrue();
        return (wish.Id, question.Id);
    }

    /// <summary>Another member who acts once the first query of a reading is done, before the next ones.</summary>
    private sealed class AfterFirstQuery(Func<Task> act) : DbCommandInterceptor
    {
        public bool HasRun { get; private set; }

        public override async ValueTask<DbDataReader> ReaderExecutedAsync(
            DbCommand command,
            CommandExecutedEventData eventData,
            DbDataReader result,
            CancellationToken cancellationToken = default)
        {
            if (!HasRun)
            {
                HasRun = true;
                await act();
            }

            return result;
        }
    }
}
