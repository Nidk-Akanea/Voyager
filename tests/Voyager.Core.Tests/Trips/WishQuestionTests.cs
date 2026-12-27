using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class WishQuestionTests
{
    #region Fields

    private static readonly Instant _now = Instant.FromUtc(2026, 12, 26, 9, 0);

    private readonly UserId _me = UserId.New();
    private readonly UserId _memberB = UserId.New();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public void Create_Question_IsOpenWithoutAnswersAndItsTextIsCleaned()
    {
        var question = WishQuestion.Create(WishQuestionId.New(), _me, _now, "  Open in August?\n ").ShouldSucceed();

        question.Text.Should().Be("Open in August?");
        question.IsOpen.Should().BeTrue();
        question.IsEdited.Should().BeFalse();
        question.Conclusion.Should().BeNull();
        question.Answers.Should().BeEmpty();
    }

    [TestMethod]
    [DataRow(null, TripsErrors.REQUIRED)]
    [DataRow("  ", TripsErrors.REQUIRED)]
    [DataRow(201, TripsErrors.TOO_LONG)]
    public void Create_TextMissingOrTooLong_IsRefused(object? text, string reason)
    {
        var typed = text is int length ? new string('x', length) : (string?)text;

        WishQuestion.Create(WishQuestionId.New(), _me, _now, typed)
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.QUESTION_FIELD, reason));
    }

    [TestMethod]
    public void Create_WithoutIdentifier_IsRefused()
    {
        var error = TripsErrors.Invalid(TripsErrors.ID_FIELD, TripsErrors.REQUIRED);

        WishQuestion.Create(new WishQuestionId(Guid.Empty), _me, _now, "Open?").ShouldFailWith(error);
        WishAnswer.Create(new WishAnswerId(Guid.Empty), _me, _now, "Yes").ShouldFailWith(error);
    }

    [TestMethod]
    public void Create_Answer_KeepsItsLineBreaks()
    {
        WishAnswer.Create(WishAnswerId.New(), _me, _now, " Yes\nEvery day ").ShouldSucceed().Text.Should().Be("Yes\nEvery day");
    }

    [TestMethod]
    [DataRow(" ", TripsErrors.REQUIRED)]
    [DataRow(1001, TripsErrors.TOO_LONG)]
    public void Create_AnswerMissingOrTooLong_IsRefused(object text, string reason)
    {
        var typed = text is int length ? new string('x', length) : (string)text;

        WishAnswer.Create(WishAnswerId.New(), _me, _now, typed)
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.ANSWER_FIELD, reason));
    }

    [TestMethod]
    public void Answer_SeveralMembers_AreInTheOrderTheyWereWritten()
    {
        var later = Answer(_me, "Every day", minutes: 5);
        var first = Answer(_memberB, "Yes", minutes: 1);

        var question = Open().Answer(later).ShouldSucceed().Answer(first).ShouldSucceed();

        question.Answers.Should().Equal(first, later);
    }

    [TestMethod]
    public void Answer_SentAgain_ChangesNothingEvenOnceClosed()
    {
        var answer = Answer(_me, "Yes");
        var closed = Open().Answer(answer).ShouldSucceed().Close("Yes").ShouldSucceed();

        closed.Answer(WishAnswer.Create(answer.Id, _me, _now, "Yes").Value).ShouldSucceed().Should().BeSameAs(closed);
        closed.Answer(WishAnswer.Create(answer.Id, _memberB, _now, "Yes").Value).ShouldFailWith(TripsErrors.IdAlreadyUsed);
    }

    [TestMethod]
    public void Correct_ByItsAuthor_SaysThatItWasEdited()
    {
        var question = Open().Correct(_me, "Open all August?").ShouldSucceed();

        question.Text.Should().Be("Open all August?");
        question.IsEdited.Should().BeTrue();
    }

    [TestMethod]
    public void Correct_SameText_IsNotAnEdition()
    {
        var answer = Answer(_me, "Yes");
        var question = Open().Answer(answer).ShouldSucceed();

        question.Correct(_me, $" {question.Text} ").ShouldSucceed().Should().BeSameAs(question);
        question.CorrectAnswer(answer.Id, _me, "Yes ").ShouldSucceed().Should().BeSameAs(question);
    }

    [TestMethod]
    public void CorrectAnswer_ByItsAuthor_ChangesOnlyThatOne()
    {
        var mine = Answer(_me, "Every days");
        var theirs = Answer(_memberB, "Yes", minutes: 1);

        var question = Open().Answer(mine).ShouldSucceed().Answer(theirs).ShouldSucceed()
            .CorrectAnswer(mine.Id, _me, "Every day").ShouldSucceed();

        question.Answers[0].Text.Should().Be("Every day");
        question.Answers[0].IsEdited.Should().BeTrue();
        question.Answers[0].CreatedAt.Should().Be(mine.CreatedAt);
        question.Answers[1].Should().BeSameAs(theirs);
        question.IsEdited.Should().BeFalse();
    }

    [TestMethod]
    public void WhatAnotherMemberWrote_IsNeitherCorrectedNorDeleted()
    {
        var theirs = Answer(_memberB, "Yes");
        var question = Open().Answer(theirs).ShouldSucceed();

        question.Correct(_memberB, "Closed?").ShouldFailWith(TripsErrors.NotTheAuthor);
        question.CheckDeletion(_memberB).ShouldFailWith(TripsErrors.NotTheAuthor);
        question.CorrectAnswer(theirs.Id, _me, "No").ShouldFailWith(TripsErrors.NotTheAuthor);
        question.DeleteAnswer(theirs.Id, _me).ShouldFailWith(TripsErrors.NotTheAuthor);
    }

    [TestMethod]
    public void ClosedQuestion_NoLongerChanges()
    {
        var mine = Answer(_me, "Yes");
        var question = Open().Answer(mine).ShouldSucceed().Close("Yes, every day").ShouldSucceed();

        question.Answer(Answer(_memberB, "No")).ShouldFailWith(TripsErrors.QuestionClosed);
        question.Correct(_me, "Closed?").ShouldFailWith(TripsErrors.QuestionClosed);
        question.CheckDeletion(_me).ShouldFailWith(TripsErrors.QuestionClosed);
        question.CorrectAnswer(mine.Id, _me, "No").ShouldFailWith(TripsErrors.QuestionClosed);
        question.DeleteAnswer(mine.Id, _me).ShouldFailWith(TripsErrors.QuestionClosed);
    }

    [TestMethod]
    [DataRow("", TripsErrors.REQUIRED)]
    [DataRow(501, TripsErrors.TOO_LONG)]
    public void Close_ConclusionMissingOrTooLong_IsRefused(object conclusion, string reason)
    {
        var typed = conclusion is int length ? new string('x', length) : (string)conclusion;

        Open().Close(typed).ShouldFailWith(TripsErrors.Invalid(TripsErrors.CONCLUSION_FIELD, reason));
    }

    [TestMethod]
    public void Close_AlreadyClosed_KeepsTheFirstConclusion()
    {
        var question = Open().Close("Yes").ShouldSucceed();

        question.Close("No").ShouldFailWith(TripsErrors.QuestionClosed);
        question.Close("Yes").ShouldSucceed().Should().BeSameAs(question);
    }

    [TestMethod]
    public void Reopen_KeepsTheAnswersAndTheConclusionUntilTheNextOne()
    {
        var answer = Answer(_memberB, "Yes");
        var question = Open().Answer(answer).ShouldSucceed().Close("Yes").ShouldSucceed().Reopen();

        question.IsOpen.Should().BeTrue();
        question.Conclusion.Should().Be("Yes");
        question.Answers.Should().Equal(answer);
        question.Reopen().Should().BeSameAs(question);
        question.Close("Only in August").ShouldSucceed().Conclusion.Should().Be("Only in August");
    }

    [TestMethod]
    public void CheckDeletion_OnlyWithoutAnswers()
    {
        var answer = Answer(_me, "Yes");
        var question = Open().Answer(answer).ShouldSucceed();

        question.CheckDeletion(_me).ShouldFailWith(TripsErrors.QuestionAnswered);
        question.DeleteAnswer(answer.Id, _me).ShouldSucceed().CheckDeletion(_me).IsSuccess.Should().BeTrue();
    }

    [TestMethod]
    public void AnswerThatIsNotThere_IsNotFound()
    {
        Open().CorrectAnswer(WishAnswerId.New(), _me, "Yes").ShouldFailWith(TripsErrors.AnswerNotFound);
        Open().DeleteAnswer(WishAnswerId.New(), _me).ShouldFailWith(TripsErrors.AnswerNotFound);
    }

    #endregion Public Methods

    #region Private Methods

    private static WishAnswer Answer(UserId author, string text, int minutes = 0) =>
        WishAnswer.Create(WishAnswerId.New(), author, _now + Duration.FromMinutes(minutes), text).Value;

    private WishQuestion Open() => WishQuestion.Create(WishQuestionId.New(), _me, _now, "Open in August?").Value;

    #endregion Private Methods
}
