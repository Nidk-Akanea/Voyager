using AwesomeAssertions;

using Google.Protobuf.WellKnownTypes;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.GroupServer.Api;
using Voyager.GroupServer.Authentication;

using static Voyager.GroupServer.Tests.TripsServer;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The questions of the wishes over gRPC (proto/voyager/trips/v1/wish_questions.proto): each call reaches its use case,
/// and the messages and the refusals say what the core did. The rules themselves are tested in Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class WishQuestionGrpcServiceTests
{
    #region Fields

    // A group the caller is not a member of.
    private const string OTHER_GROUP = "01960000-0000-7000-8000-0000000000aa";
    private const string UNKNOWN_ID = "01960000-0000-7000-8000-0000000000ff";

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task WholeLifeOfAQuestion_IsShownOnTheBoard()
    {
        using var server = new TripsServer();
        var (tripId, wishId) = await AddWishToWorkOnAsync(server);
        var questionId = NewId();
        var answerId = NewId();
        var questions = server.WishQuestions;

        await questions.AskWishQuestionAsync(new() { WishId = wishId, QuestionId = questionId, Text = "Open?" });
        await questions.CorrectWishQuestionAsync(new() { WishId = wishId, QuestionId = questionId, Text = "Open in August?" });
        await AnswerAsync(server, wishId, questionId, answerId, "Every days");
        await questions.CorrectWishAnswerAsync(
            new() { WishId = wishId, QuestionId = questionId, AnswerId = answerId, Text = "Every day\nbut Sunday" });

        var expected = new WishQuestion
        {
            QuestionId = questionId,
            Text = "Open in August?",
            AskedByMe = true,
            AuthorName = DevelopmentIdentity.DISPLAY_NAME,
            AskedAt = Timestamp.FromDateTimeOffset(Now.ToDateTimeOffset()),
            IsEdited = true,
            IsOpen = true,
            Answers =
            {
                new WishAnswer
                {
                    AnswerId = answerId,
                    Text = "Every day\nbut Sunday",
                    WrittenByMe = true,
                    AuthorName = DevelopmentIdentity.DISPLAY_NAME,
                    WrittenAt = Timestamp.FromDateTimeOffset(Now.ToDateTimeOffset()),
                    IsEdited = true,
                },
            },
        };
        (await WishAsync(server, tripId)).Questions.Should().Equal(expected);

        await CloseAsync(server, wishId, questionId, "Not on Sundays");
        var closed = await WishAsync(server, tripId);
        closed.Questions.Should().Equal(new WishQuestion(expected) { IsOpen = false, Conclusion = "Not on Sundays" });
        closed.Concerns.Should().BeEmpty();

        await questions.ReopenWishQuestionAsync(new() { WishId = wishId, QuestionId = questionId });
        (await WishAsync(server, tripId)).Questions.Should().Equal(new WishQuestion(expected) { Conclusion = "Not on Sundays" });

        await questions.DeleteWishAnswerAsync(new() { WishId = wishId, QuestionId = questionId, AnswerId = answerId });
        await questions.DeleteWishQuestionAsync(new() { WishId = wishId, QuestionId = questionId });
        (await WishAsync(server, tripId)).Questions.Should().BeEmpty();
    }

    [TestMethod]
    public async Task Concerns_AreTheOpenQuestionsAndTheConditions()
    {
        using var server = new TripsServer();
        var seeded = server.SeedQuestionOfSomeoneElse(DevelopmentGroup);

        await server.WishBoard.GiveWishOpinionAsync(
            new() { WishId = seeded.WishId, Level = WishOpinionLevel.YesBut, Comment = "Not in the morning" });

        // The development server knows no other account than the caller's: the other member has no name yet.
        (await WishAsync(server, seeded.TripId)).Concerns.Should().Equal(
            new WishConcern { Kind = WishConcernKind.Question, Text = "Open in August?" },
            new WishConcern
            {
                Kind = WishConcernKind.Condition,
                Text = "Not in the morning",
                RaisedByMe = true,
                MemberName = DevelopmentIdentity.DISPLAY_NAME,
            });
    }

    [TestMethod]
    public async Task AskWishQuestion_NewWish_IsRefusedAsARuleNotMet()
    {
        using var server = new TripsServer();
        var (_, wishId) = server.SeedWishOfSomeoneElse(DevelopmentGroup);

        var call = async () => await AskAsync(server, wishId, NewId(), "Open?");

        await ShouldBeRefusedAsync(call, StatusCode.FailedPrecondition, "NOT_BEING_WORKED_ON");
    }

    [TestMethod]
    [DataRow(0, "QUESTION_REQUIRED", DisplayName = "no question")]
    [DataRow(201, "QUESTION_TOO_LONG", DisplayName = "a question too long")]
    public async Task AskWishQuestion_InvalidText_IsRefusedOnTheField(int length, string reason)
    {
        using var server = new TripsServer();
        var (_, wishId) = await AddWishToWorkOnAsync(server);

        var call = async () => await AskAsync(server, wishId, NewId(), new string('a', length));

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, reason);
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "question");
    }

    [TestMethod]
    [DataRow("", "ID_REQUIRED")]
    [DataRow("not-a-uuid", "ID_MALFORMED")]
    public async Task Creations_InvalidIdentifier_AreRefusedOnTheField(string id, string reason)
    {
        using var server = new TripsServer();
        var seeded = server.SeedQuestionOfSomeoneElse(DevelopmentGroup);

        var ask = async () => await AskAsync(server, seeded.WishId, id, "Open?");
        var answer = async () => await AnswerAsync(server, seeded.WishId, seeded.QuestionId, id, "Yes");

        await ShouldBeRefusedAsync(ask, StatusCode.InvalidArgument, reason);
        await ShouldBeRefusedAsync(answer, StatusCode.InvalidArgument, reason);
    }

    [TestMethod]
    public async Task AnswerWishQuestion_NoTextOrTooLong_IsRefusedOnTheField()
    {
        using var server = new TripsServer();
        var seeded = server.SeedQuestionOfSomeoneElse(DevelopmentGroup);

        var none = async () => await AnswerAsync(server, seeded.WishId, seeded.QuestionId, NewId(), " ");
        var tooLong = async () => await AnswerAsync(server, seeded.WishId, seeded.QuestionId, NewId(), new string('a', 1001));

        var info = await ShouldBeRefusedAsync(none, StatusCode.InvalidArgument, "ANSWER_REQUIRED");
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "answer");
        await ShouldBeRefusedAsync(tooLong, StatusCode.InvalidArgument, "ANSWER_TOO_LONG");
    }

    [TestMethod]
    public async Task CloseWishQuestion_WithoutConclusion_IsRefusedOnTheField()
    {
        using var server = new TripsServer();
        var seeded = server.SeedQuestionOfSomeoneElse(DevelopmentGroup);

        var call = async () => await CloseAsync(server, seeded.WishId, seeded.QuestionId, string.Empty);

        var info = await ShouldBeRefusedAsync(call, StatusCode.InvalidArgument, "CONCLUSION_REQUIRED");
        info.Metadata.Should().Contain(Refusal.FIELD_METADATA, "conclusion");
    }

    [TestMethod]
    public async Task WhatAnotherMemberWrote_IsNeitherCorrectedNorDeleted()
    {
        using var server = new TripsServer();
        var (_, wishId, questionId, answerId) = server.SeedQuestionOfSomeoneElse(DevelopmentGroup);
        var questions = server.WishQuestions;
        Func<Task>[] changes =
        [
            async () => await questions.CorrectWishQuestionAsync(new() { WishId = wishId, QuestionId = questionId, Text = "Open?" }),
            async () => await questions.DeleteWishQuestionAsync(new() { WishId = wishId, QuestionId = questionId }),
            async () => await questions.CorrectWishAnswerAsync(
                new() { WishId = wishId, QuestionId = questionId, AnswerId = answerId, Text = "No" }),
            async () => await questions.DeleteWishAnswerAsync(
                new() { WishId = wishId, QuestionId = questionId, AnswerId = answerId }),
        ];

        foreach (var change in changes)
        {
            await ShouldBeRefusedAsync(change, StatusCode.PermissionDenied, "NOT_THE_AUTHOR");
        }
    }

    [TestMethod]
    public async Task AnswerWishQuestion_ClosedQuestion_IsRefusedAsARuleNotMet()
    {
        using var server = new TripsServer();
        var seeded = server.SeedQuestionOfSomeoneElse(DevelopmentGroup);
        await CloseAsync(server, seeded.WishId, seeded.QuestionId, "Not on Sundays");

        var call = async () => await AnswerAsync(server, seeded.WishId, seeded.QuestionId, NewId(), "Yes");

        await ShouldBeRefusedAsync(call, StatusCode.FailedPrecondition, "QUESTION_CLOSED");
    }

    [TestMethod]
    [DataRow("not-a-uuid", DisplayName = "not a UUID")]
    [DataRow(UNKNOWN_ID, DisplayName = "unknown")]
    public async Task Changes_QuestionOrAnswerThatIsNotThere_AreRefusedAsNotFound(string id)
    {
        using var server = new TripsServer();
        var seeded = server.SeedQuestionOfSomeoneElse(DevelopmentGroup);

        var close = async () => await CloseAsync(server, seeded.WishId, id, "Yes");
        var delete = async () => await server.WishQuestions.DeleteWishAnswerAsync(
            new() { WishId = seeded.WishId, QuestionId = seeded.QuestionId, AnswerId = id });

        await ShouldBeRefusedAsync(close, StatusCode.NotFound, "QUESTION_NOT_FOUND");
        await ShouldBeRefusedAsync(delete, StatusCode.NotFound, "ANSWER_NOT_FOUND");
    }

    [TestMethod]
    [DataRow("another group", DisplayName = "a wish of another group")]
    [DataRow("not-a-uuid", DisplayName = "not a UUID")]
    [DataRow(UNKNOWN_ID, DisplayName = "an unknown wish")]
    public async Task Changes_WishTheCallerDoesNotSee_AreAllRefusedAsWishNotFound(string id)
    {
        using var server = new TripsServer();
        var (_, foreign, questionId, answerId) = server.SeedQuestionOfSomeoneElse(OTHER_GROUP);
        var wishId = id == "another group" ? foreign : id;
        var questions = server.WishQuestions;
        Func<Task>[] changes =
        [
            async () => await AskAsync(server, wishId, NewId(), "Open?"),
            async () => await questions.CorrectWishQuestionAsync(new() { WishId = wishId, QuestionId = questionId, Text = "Open?" }),
            async () => await questions.DeleteWishQuestionAsync(new() { WishId = wishId, QuestionId = questionId }),
            async () => await AnswerAsync(server, wishId, questionId, NewId(), "Yes"),
            async () => await questions.CorrectWishAnswerAsync(
                new() { WishId = wishId, QuestionId = questionId, AnswerId = answerId, Text = "No" }),
            async () => await questions.DeleteWishAnswerAsync(
                new() { WishId = wishId, QuestionId = questionId, AnswerId = answerId }),
            async () => await CloseAsync(server, wishId, questionId, "Yes"),
            async () => await questions.ReopenWishQuestionAsync(new() { WishId = wishId, QuestionId = questionId }),
        ];

        foreach (var change in changes)
        {
            await ShouldBeRefusedAsync(change, StatusCode.NotFound, "WISH_NOT_FOUND");
        }
    }

    #endregion Public Methods

    #region Private Methods

    private static async Task<(string TripId, string WishId)> AddWishToWorkOnAsync(TripsServer server)
    {
        var trip = await server.CreateTripAsync();
        var wishId = NewId();
        await server.Wishes.AddWishAsync(
            new() { WishId = wishId, TripId = trip.TripId, Details = new WishDetails { Text = "Kayak", Kind = WishKind.Activity } });
        await server.WishBoard.ChangeWishStatusAsync(new() { WishId = wishId, Status = WishStatus.ToWorkOn });
        return (trip.TripId, wishId);
    }

    private static async Task AnswerAsync(TripsServer server, string wishId, string questionId, string answerId, string text) =>
        await server.WishQuestions.AnswerWishQuestionAsync(
            new() { WishId = wishId, QuestionId = questionId, AnswerId = answerId, Text = text });

    private static async Task AskAsync(TripsServer server, string wishId, string questionId, string text) =>
        await server.WishQuestions.AskWishQuestionAsync(new() { WishId = wishId, QuestionId = questionId, Text = text });

    private static async Task CloseAsync(TripsServer server, string wishId, string questionId, string conclusion) =>
        await server.WishQuestions.CloseWishQuestionAsync(
            new() { WishId = wishId, QuestionId = questionId, Conclusion = conclusion });

    // The only wish of the trip, as the board shows it.
    private static async Task<Wish> WishAsync(TripsServer server, string tripId) =>
        (await server.WishBoard.GetWishBoardAsync(new() { TripId = tripId })).Columns.SelectMany(column => column.Wishes)
        .Should().ContainSingle().Subject;

    #endregion Private Methods
}
