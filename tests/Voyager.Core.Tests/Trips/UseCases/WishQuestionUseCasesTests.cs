using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

/// <summary>
/// The use cases of the questions of a wish, together: each one checks the access, then runs a rule tested on
/// <see cref="WishQuestion"/> and <see cref="WishStanding"/>.
/// </summary>
[TestClass]
public sealed class WishQuestionUseCasesTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task WholeLifeOfAQuestion_BetweenTwoMembers()
    {
        var kayak = AddKayak();
        var id = WishQuestionId.New();
        var answer = WishAnswerId.New();

        (await AskAsync(_world.Me, kayak.Id, id, "Open in Augst?")).IsSuccess.Should().BeTrue();
        (await CorrectAsync(_world.Me, kayak.Id, id, "Open in August?")).IsSuccess.Should().BeTrue();
        (await AnswerAsync(_world.MemberB, kayak.Id, id, answer, "Yes, every days")).IsSuccess.Should().BeTrue();
        (await CorrectAnswerAsync(_world.MemberB, kayak.Id, id, answer, "Yes, every day")).IsSuccess.Should().BeTrue();
        StandingOf(kayak).Concerns.Should().ContainSingle();

        (await CloseAsync(_world.MemberB, kayak.Id, id, "Every day")).IsSuccess.Should().BeTrue();

        var question = StandingOf(kayak).Questions.Should().ContainSingle().Subject;
        question.AuthorId.Should().Be(_world.Me);
        question.CreatedAt.Should().Be(_world.Clock.GetCurrentInstant());
        (question.Text, question.IsOpen, question.Conclusion).Should().Be(("Open in August?", false, "Every day"));
        question.Answers.Should().ContainSingle(kept => kept.AuthorId == _world.MemberB && kept.Text == "Yes, every day");
        StandingOf(kayak).Concerns.Should().BeEmpty();

        (await ReopenAsync(_world.Me, kayak.Id, id)).IsSuccess.Should().BeTrue();
        (await DeleteAsync(_world.Me, kayak.Id, id)).ShouldFailWith(TripsErrors.QuestionAnswered);
        (await DeleteAnswerAsync(_world.MemberB, kayak.Id, id, answer)).IsSuccess.Should().BeTrue();
        (await DeleteAsync(_world.Me, kayak.Id, id)).IsSuccess.Should().BeTrue();
        StandingOf(kayak).Questions.Should().BeEmpty();
    }

    [TestMethod]
    public async Task AskAsync_SentAgain_AsksOnce()
    {
        var kayak = AddKayak();
        var id = WishQuestionId.New();

        await AskAsync(_world.Me, kayak.Id, id, "Far?");
        (await AskAsync(_world.Me, kayak.Id, id, "Far?")).IsSuccess.Should().BeTrue();

        StandingOf(kayak).Questions.Should().ContainSingle();
    }

    [TestMethod]
    public async Task AnswerAsync_ClosedByAnotherMemberMeanwhile_IsRefusedAndTheAnswerIsNotKept()
    {
        var kayak = AddKayak();
        var id = WishQuestionId.New();
        await AskAsync(_world.Me, kayak.Id, id, "Far?");
        _world.Wishes.BeforeNextChange = () => CloseAsync(_world.MemberB, kayak.Id, id, "One hour");

        (await AnswerAsync(_world.Me, kayak.Id, id, WishAnswerId.New(), "Two hours")).ShouldFailWith(TripsErrors.QuestionClosed);

        StandingOf(kayak).Questions.Single().Answers.Should().BeEmpty();
    }

    [TestMethod]
    [DataRow(WishStatus.New)]
    [DataRow(WishStatus.Selected)]
    [DataRow(WishStatus.Rejected)]
    public async Task EveryChange_WishTheGroupDoesNotWorkOn_IsRefused(WishStatus status)
    {
        var kayak = _world.AddWish(_world.AddTripOfMyGroup(), "Kayak", status: status);

        foreach (var change in EveryChange(_world.Me, kayak.Id))
        {
            (await change()).ShouldFailWith(TripsErrors.NotBeingWorkedOn);
        }
    }

    [TestMethod]
    public async Task EveryChange_MemberOfAnotherGroup_ReceivesWishNotFoundWhateverTheRequest()
    {
        var kayak = AddKayak();

        foreach (var change in EveryChange(_world.MemberC, kayak.Id))
        {
            (await change()).ShouldFailWith(TripsErrors.WishNotFound);
        }

        (await AskAsync(_world.MemberC, kayak.Id, WishQuestionId.New(), text: null)).ShouldFailWith(TripsErrors.WishNotFound);
        StandingOf(kayak).Questions.Should().BeEmpty();
    }

    [TestMethod]
    public async Task EveryChange_WishDeletedMeanwhile_ReceivesWishNotFound()
    {
        for (var index = 0; index < EveryChange(_world.Me, WishId.New()).Count; index++)
        {
            var kayak = AddKayak();
            _world.Wishes.BeforeNextChange = () => _world.Wishes.DeleteAsync(kayak.Id, CancellationToken.None);

            (await EveryChange(_world.Me, kayak.Id)[index]()).ShouldFailWith(TripsErrors.WishNotFound);
        }
    }

    [TestMethod]
    public async Task EveryChangeButAsking_QuestionThatIsNotThere_IsRefused()
    {
        var kayak = AddKayak();

        foreach (var change in EveryChange(_world.Me, kayak.Id).Skip(1))
        {
            (await change()).ShouldFailWith(TripsErrors.QuestionNotFound);
        }
    }

    [TestMethod]
    public void Commands_WrittenAsText_ShowNothingOfWhatWasTyped()
    {
        var wish = WishId.New();
        var question = WishQuestionId.New();
        object[] commands =
        [
            new AskWishQuestion.Command(_world.Me, wish, question, "Secret"),
            new CorrectWishQuestion.Command(_world.Me, wish, question, "Secret"),
            new AnswerWishQuestion.Command(_world.Me, wish, question, WishAnswerId.New(), "Secret"),
            new CorrectWishAnswer.Command(_world.Me, wish, question, WishAnswerId.New(), "Secret"),
            new CloseWishQuestion.Command(_world.Me, wish, question, "Secret"),
        ];

        commands.Should().OnlyContain(command => !command.ToString()!.Contains("Secret"));
    }

    #endregion Public Methods

    #region Private Methods

    private Wish AddKayak() => _world.AddWish(_world.AddTripOfMyGroup(), "Kayak", status: WishStatus.ToWorkOn);

    private Task<Result<Unit>> AnswerAsync(UserId caller, WishId wish, WishQuestionId question, WishAnswerId id, string? text) =>
        new AnswerWishQuestion(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups, _world.Clock)
            .ExecuteAsync(new(caller, wish, question, id, text), CancellationToken.None);

    private Task<Result<Unit>> AskAsync(UserId caller, WishId wish, WishQuestionId id, string? text) =>
        new AskWishQuestion(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups, _world.Clock)
            .ExecuteAsync(new(caller, wish, id, text), CancellationToken.None);

    private Task<Result<Unit>> CloseAsync(UserId caller, WishId wish, WishQuestionId question, string? conclusion) =>
        new CloseWishQuestion(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, question, conclusion), CancellationToken.None);

    private Task<Result<Unit>> CorrectAnswerAsync(
        UserId caller,
        WishId wish,
        WishQuestionId question,
        WishAnswerId answer,
        string? text) =>
        new CorrectWishAnswer(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, question, answer, text), CancellationToken.None);

    private Task<Result<Unit>> CorrectAsync(UserId caller, WishId wish, WishQuestionId question, string? text) =>
        new CorrectWishQuestion(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, question, text), CancellationToken.None);

    private Task<Result<Unit>> DeleteAnswerAsync(UserId caller, WishId wish, WishQuestionId question, WishAnswerId answer) =>
        new DeleteWishAnswer(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, question, answer), CancellationToken.None);

    private Task<Result<Unit>> DeleteAsync(UserId caller, WishId wish, WishQuestionId question) =>
        new DeleteWishQuestion(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, question), CancellationToken.None);

    // Asking first, then the changes of a question that is not there.
    private IReadOnlyList<Func<Task<Result<Unit>>>> EveryChange(UserId caller, WishId wish)
    {
        var question = WishQuestionId.New();
        var answer = WishAnswerId.New();
        return
        [
            () => AskAsync(caller, wish, question, "Far?"),
            () => CorrectAsync(caller, wish, question, "Far?"),
            () => DeleteAsync(caller, wish, question),
            () => AnswerAsync(caller, wish, question, answer, "One hour"),
            () => CorrectAnswerAsync(caller, wish, question, answer, "One hour"),
            () => DeleteAnswerAsync(caller, wish, question, answer),
            () => CloseAsync(caller, wish, question, "One hour"),
            () => ReopenAsync(caller, wish, question),
        ];
    }

    private Task<Result<Unit>> ReopenAsync(UserId caller, WishId wish, WishQuestionId question) =>
        new ReopenWishQuestion(_world.Wishes, _world.Wishes, _world.Trips, _world.Groups)
            .ExecuteAsync(new(caller, wish, question), CancellationToken.None);

    private WishStanding StandingOf(Wish wish) => _world.Wishes.Find(wish.Id)!.Standing;

    #endregion Private Methods
}
