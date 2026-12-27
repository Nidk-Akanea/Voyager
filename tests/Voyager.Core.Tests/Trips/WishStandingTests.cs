using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class WishStandingTests
{
    #region Fields

    private static readonly UserId _me = UserId.New();
    private static readonly UserId _memberB = UserId.New();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public void Initial_IsNewWithoutOpinionsNorScore()
    {
        WishStanding.Initial.Status.Should().Be(WishStatus.New);
        WishStanding.Initial.Opinions.Should().BeEmpty();
        WishStanding.Initial.Score.Should().Be(0);
        WishStanding.Initial.IsMustHave.Should().BeFalse();
    }

    [TestMethod]
    public void Score_IsTheSumOfThePoints()
    {
        Standing(WishStatus.New, (_me, WishOpinionLevel.LoveIt), (_memberB, WishOpinionLevel.FineByMe)).Score.Should().Be(5);
    }

    [TestMethod]
    public void Opinions_OnlyNotForMe_ScoreZeroButAreThere()
    {
        var standing = Standing(WishStatus.New, (_me, WishOpinionLevel.NotForMe));

        standing.Score.Should().Be(0);
        standing.Opinions.Should().ContainSingle("a wish no one likes differs from a wish without opinions");
    }

    [TestMethod]
    public void Opinions_AreTheMostFavorableFirstWhateverTheOrderGiven()
    {
        var standing = Standing(WishStatus.New, (_me, WishOpinionLevel.YesBut), (_memberB, WishOpinionLevel.MustHave));

        standing.Opinions.Select(opinion => opinion.MemberId).Should().Equal(_memberB, _me);
    }

    [TestMethod]
    public void OpinionOf_GivesTheOneOfTheMemberOrNone()
    {
        var standing = Standing(WishStatus.New, (_memberB, WishOpinionLevel.LoveIt));

        standing.OpinionOf(_memberB)!.Level.Should().Be(WishOpinionLevel.LoveIt);
        standing.OpinionOf(_me).Should().BeNull();
    }

    [TestMethod]
    [DataRow(WishStatus.New, new[] { WishStatus.ToWorkOn })]
    [DataRow(WishStatus.ToWorkOn, new[] { WishStatus.Selected, WishStatus.Rejected })]
    [DataRow(WishStatus.Selected, new[] { WishStatus.ToWorkOn })]
    [DataRow(WishStatus.Rejected, new[] { WishStatus.ToWorkOn })]
    public void CanBecome_OnlyWhatFollowsOnThePathOrTheSame(WishStatus from, WishStatus[] next)
    {
        var standing = Standing(from);

        standing.NextStatuses.Should().Equal(next);
        Enum.GetValues<WishStatus>().Where(standing.CanBecome).Should().BeEquivalentTo([from, .. next]);
    }

    [TestMethod]
    [DataRow(WishStatus.ToWorkOn, WishStatus.Rejected, WishOpinionLevel.MustHave, true)]
    [DataRow(WishStatus.Rejected, WishStatus.Rejected, WishOpinionLevel.MustHave, false)]
    [DataRow(WishStatus.New, WishStatus.ToWorkOn, WishOpinionLevel.MustHave, false)]
    [DataRow(WishStatus.ToWorkOn, WishStatus.Selected, WishOpinionLevel.MustHave, false)]
    [DataRow(WishStatus.Rejected, WishStatus.ToWorkOn, WishOpinionLevel.MustHave, false)]
    [DataRow(WishStatus.ToWorkOn, WishStatus.Rejected, WishOpinionLevel.LoveIt, false)]
    public void NeedsConfirmation_OnlyToRejectAMustHave(WishStatus from, WishStatus to, WishOpinionLevel level, bool expected)
    {
        Standing(from, (_memberB, level)).NeedsConfirmation(to).Should().Be(expected);
    }

    [TestMethod]
    public void Questions_OpenFirstThenTheOldest()
    {
        var closed = Question("Expensive?").Close("No").Value;
        var late = Question("Far?", minutes: 9);
        var early = Question("Open in August?", minutes: 3);

        new WishStanding(WishStatus.ToWorkOn, [], [closed, late, early]).Questions.Should().Equal(early, late, closed);
    }

    [TestMethod]
    public void Concerns_AreTheOpenQuestionsAndTheConditions()
    {
        var standing = new WishStanding(
            WishStatus.ToWorkOn,
            [
                WishOpinion.Restore(_me, WishOpinionLevel.LoveIt, "On the sea"),
                WishOpinion.Restore(_memberB, WishOpinionLevel.YesBut, "Not in the morning"),
            ],
            [Question("Expensive?").Close("No").Value, Question("Open in August?")]);

        standing.Concerns.Select(concern => (concern.Kind, concern.MemberId, concern.Text)).Should().Equal(
            (WishConcernKind.Question, _me, "Open in August?"),
            (WishConcernKind.Condition, _memberB, "Not in the morning"));
    }

    [TestMethod]
    [DataRow(WishStatus.New)]
    [DataRow(WishStatus.Selected)]
    [DataRow(WishStatus.Rejected)]
    public void Questions_WishTheGroupDoesNotWorkOn_DoNotChange(WishStatus status)
    {
        var question = Question("Open in August?");
        var standing = new WishStanding(status, [], [question]);

        standing.Ask(Question("Far?")).ShouldFailWith(TripsErrors.NotBeingWorkedOn);
        standing.FindQuestionToChange(question.Id).ShouldFailWith(TripsErrors.NotBeingWorkedOn);
    }

    [TestMethod]
    [DataRow(WishStatus.Selected)]
    [DataRow(WishStatus.Rejected)]
    public void AskAndAnswer_SentAgainOnceTheWishIsDecided_ChangeNothing(WishStatus status)
    {
        var answer = WishAnswer.Create(WishAnswerId.New(), _me, Instant.FromUtc(2026, 12, 26, 9, 0), "Yes").Value;
        var question = Question("Open in August?").Answer(answer).Value;
        var standing = new WishStanding(status, [], [question]);

        standing.Ask(Question("Open in August?", id: question.Id)).ShouldSucceed().Should().BeSameAs(question);
        standing.Answer(question.Id, answer).ShouldSucceed().Should().BeSameAs(question);
        standing.Answer(question.Id, WishAnswer.Create(WishAnswerId.New(), _me, answer.CreatedAt, "No").Value)
            .ShouldFailWith(TripsErrors.NotBeingWorkedOn);
    }

    [TestMethod]
    public void Ask_SentAgain_IsTheSameQuestion()
    {
        var question = Question("Open in August?");
        var standing = new WishStanding(WishStatus.ToWorkOn, [], [question]);

        standing.Ask(Question("Open in August?", id: question.Id)).ShouldSucceed().Should().BeSameAs(question);
        standing.Ask(Question("Far?", id: question.Id)).ShouldFailWith(TripsErrors.IdAlreadyUsed);
    }

    #endregion Public Methods

    #region Private Methods

    private static WishQuestion Question(string text, int minutes = 0, WishQuestionId? id = null) =>
        WishQuestion.Create(id ?? WishQuestionId.New(), _me, Instant.FromUtc(2026, 12, 26, 9, minutes), text).Value;

    private static WishStanding Standing(WishStatus status, params (UserId Member, WishOpinionLevel Level)[] opinions) =>
        new(status, opinions.Select(opinion => WishOpinion.Restore(opinion.Member, opinion.Level, comment: null)), []);

    #endregion Private Methods
}
