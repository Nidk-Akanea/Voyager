using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Contracts;

/// <summary>
/// What <see cref="IWishQuestionRepository"/> promises, run on the fake of the core and on PostgreSQL, like
/// <see cref="WishRepositoryContract"/>.
/// </summary>
[TestClass]
public abstract class WishQuestionRepositoryContract
{
    private static readonly Instant _now = Instant.FromUtc(2026, 12, 26, 9, 0);

    private readonly UserId _me = UserId.New();
    private readonly UserId _memberB = UserId.New();

    protected abstract IWishBoardRepository Board { get; }

    protected abstract IWishQuestionRepository Questions { get; }

    protected abstract IWishRepository Wishes { get; }

    [TestMethod]
    public async Task Change_WholeLifeOfAQuestion_ReadsBackTheSameEachTime()
    {
        var kayak = await AddAsync(await NewTripAsync());
        var question = Question("Open in August?");
        var first = Answer(_memberB, "Yes\nEvery day");
        var second = Answer(_me, "Not on Mondays", minutes: 2);
        Func<WishQuestion, WishQuestion>[] changes =
        [
            current => current.Answer(first).Value,
            current => current.Answer(second).Value,
            current => current.Correct(_me, "Open all August?").Value,
            current => current.CorrectAnswer(second.Id, _me, "Not on Sundays").Value,
            current => current.DeleteAnswer(first.Id, _memberB).Value,
            current => current.Close("Every day but Sunday").Value,
            current => current.Reopen(),
        ];

        await ShouldSaveAsync(kayak, question);
        foreach (var change in changes)
        {
            question = change(question);
            await ShouldSaveAsync(kayak, question);
        }
    }

    [TestMethod]
    public async Task Change_GivesTheStandingAsItIs()
    {
        var kayak = await AddAsync(await NewTripAsync());
        await Board.ChangeStatusAsync(kayak, WishStatus.ToWorkOn, confirmed: false, CancellationToken.None);
        await SaveAsync(kayak, Question("Far?"));
        WishStanding? given = null;

        await Questions.ChangeAsync(
            kayak,
            standing =>
            {
                given = standing;
                return Result.Failure<WishQuestion>(TripsErrors.NotTheAuthor);
            },
            CancellationToken.None);

        given!.Status.Should().Be(WishStatus.ToWorkOn);
        given.Questions.Should().ContainSingle(question => question.Text == "Far?");
    }

    [TestMethod]
    public async Task Change_Refused_KeepsNothingAndSaysWhy()
    {
        var kayak = await AddAsync(await NewTripAsync());

        var result = await Questions.ChangeAsync(
            kayak, _ => Result.Failure<WishQuestion>(TripsErrors.QuestionClosed), CancellationToken.None);

        result.ShouldFailWith(TripsErrors.QuestionClosed);
        (await QuestionsOfAsync(kayak)).Should().BeEmpty();
    }

    [TestMethod]
    public async Task Change_OtherQuestionsAndTheRestOfTheStanding_DoNotChange()
    {
        var kayak = await AddAsync(await NewTripAsync());
        var opinion = WishOpinion.Restore(_me, WishOpinionLevel.LoveIt, "On the sea");
        await Board.GiveOpinionAsync(kayak, opinion, CancellationToken.None);
        var far = Question("Far?").Answer(Answer(_me, "One hour")).Value;
        await SaveAsync(kayak, far);

        await SaveAsync(kayak, Question("Expensive?", minutes: 1).Answer(Answer(_memberB, "No")).Value);

        var standing = await StandingAsync(kayak);
        standing.Opinions.Should().BeEquivalentTo([opinion]);
        standing.Questions.Should().HaveCount(2);
        standing.Questions[0].Should().BeEquivalentTo(far);
    }

    [TestMethod]
    public async Task OtherChangesOfTheWish_KeepItsQuestions()
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip);
        var lisbon = await AddAsync(trip, WishKind.Place);
        var question = Question("Far?").Answer(Answer(_me, "One hour")).Value;
        await SaveAsync(kayak, question);

        await Wishes.UpdateAsync(kayak, new WishDetails("Canoe", null, WishKind.Theme), CancellationToken.None);
        await Wishes.AttachAsync(kayak, lisbon, CancellationToken.None);
        await Board.ChangeStatusAsync(kayak, WishStatus.ToWorkOn, confirmed: false, CancellationToken.None);
        await Board.GiveOpinionAsync(kayak, WishOpinion.Restore(_me, WishOpinionLevel.LoveIt, null), CancellationToken.None);
        await Board.WithdrawOpinionAsync(kayak, _me, CancellationToken.None);

        (await QuestionsOfAsync(kayak)).Should().ContainSingle().Which.Should().BeEquivalentTo(question);
        (await Wishes.ListByTripAsync(trip, CancellationToken.None))
            .Single(wish => wish.Id == kayak).Standing.Questions.Should().ContainSingle().Which.Should().BeEquivalentTo(question);
    }

    [TestMethod]
    public async Task Change_IdentifierOfAnotherWishOrQuestion_IsRefusedAndNothingChanges()
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip);
        var sailing = await AddAsync(trip);
        var answer = Answer(_me, "One hour");
        var far = Question("Far?").Answer(answer).Value;
        await SaveAsync(kayak, far);

        var stolen = await ChangeAsync(sailing, Question("Expensive?", id: far.Id));
        var stolenAnswer = await ChangeAsync(sailing, Question("Expensive?").Answer(answer).Value);

        stolen.ShouldFailWith(TripsErrors.IdAlreadyUsed);
        stolenAnswer.ShouldFailWith(TripsErrors.IdAlreadyUsed);
        (await QuestionsOfAsync(sailing)).Should().BeEmpty();
        (await QuestionsOfAsync(kayak)).Should().ContainSingle().Which.Should().BeEquivalentTo(far);
    }

    [TestMethod]
    public async Task Delete_Question_TakesItsAnswersAndLeavesTheOthers()
    {
        var kayak = await AddAsync(await NewTripAsync());
        var far = Question("Far?").Answer(Answer(_me, "One hour")).Value;
        var expensive = Question("Expensive?");
        await SaveAsync(kayak, far);
        await SaveAsync(kayak, expensive);

        (await Questions.DeleteAsync(kayak, far.Id, _ => Result.Success(), CancellationToken.None)).IsSuccess.Should().BeTrue();

        (await QuestionsOfAsync(kayak)).Should().ContainSingle(question => question.Id == expensive.Id);

        // Its answers are gone too: their identifiers are free again.
        await ShouldSaveAsync(kayak, Question("Far?").Answer(far.Answers[0]).Value);
    }

    [TestMethod]
    public async Task Delete_Refused_KeepsTheQuestionAndSaysWhy()
    {
        var kayak = await AddAsync(await NewTripAsync());
        var far = Question("Far?");
        await SaveAsync(kayak, far);

        var result = await Questions.DeleteAsync(
            kayak, far.Id, _ => Result.Failure<Unit>(TripsErrors.QuestionAnswered), CancellationToken.None);

        result.ShouldFailWith(TripsErrors.QuestionAnswered);
        (await QuestionsOfAsync(kayak)).Should().ContainSingle();
    }

    [TestMethod]
    public async Task Changes_WishThatIsGone_AreRefused()
    {
        var gone = WishId.New();

        (await ChangeAsync(gone, Question("Far?"))).ShouldFailWith(TripsErrors.WishNotFound);
        (await Questions.DeleteAsync(gone, WishQuestionId.New(), _ => Result.Success(), CancellationToken.None))
            .ShouldFailWith(TripsErrors.WishNotFound);
    }

    [TestMethod]
    public async Task DeleteWish_ThenAddWithTheSameIdentifier_HasNoQuestion()
    {
        var trip = await NewTripAsync();
        var kayak = await AddAsync(trip);
        await SaveAsync(kayak, Question("Far?").Answer(Answer(_me, "One hour")).Value);

        await Wishes.DeleteAsync(kayak, CancellationToken.None);
        await AddAsync(trip, id: kayak);

        (await QuestionsOfAsync(kayak)).Should().BeEmpty();
    }

    protected abstract Task<TripId> NewTripAsync();

    private static WishAnswer Answer(UserId author, string text, int minutes = 0) =>
        WishAnswer.Create(WishAnswerId.New(), author, _now + Duration.FromMinutes(minutes), text).Value;

    private async Task<WishId> AddAsync(TripId trip, WishKind kind = WishKind.Activity, WishId? id = null)
    {
        var wish = Wish.Create(id ?? WishId.New(), trip, _me, _now, new WishDetails("Kayak", null, kind)).Value;
        (await Wishes.TryAddAsync(wish, CancellationToken.None)).Should().BeTrue("the wish is made to be kept");
        return wish.Id;
    }

    // As the changes of the core do: an answer that is already there is given back as it is.
    private Task<Result<Unit>> ChangeAsync(WishId wish, WishQuestion question) =>
        Questions.ChangeAsync(wish, _ => Result.Success(question), CancellationToken.None);

    private WishQuestion Question(string text, int minutes = 0, WishQuestionId? id = null) =>
        WishQuestion.Create(id ?? WishQuestionId.New(), _me, _now + Duration.FromMinutes(minutes), text).Value;

    private async Task<IReadOnlyList<WishQuestion>> QuestionsOfAsync(WishId wish) => (await StandingAsync(wish)).Questions;

    private async Task SaveAsync(WishId wish, WishQuestion question) =>
        (await ChangeAsync(wish, question)).IsSuccess.Should().BeTrue();

    private async Task ShouldSaveAsync(WishId wish, WishQuestion question)
    {
        await SaveAsync(wish, question);
        (await QuestionsOfAsync(wish)).Should().ContainSingle(kept => kept.Id == question.Id)
            .Which.Should().BeEquivalentTo(question, options => options.WithStrictOrdering());
    }

    private async Task<WishStanding> StandingAsync(WishId wish) =>
        (await Wishes.FindAsync(wish, CancellationToken.None))?.Standing
        ?? throw new AssertFailedException("The wish is expected to exist.");
}
