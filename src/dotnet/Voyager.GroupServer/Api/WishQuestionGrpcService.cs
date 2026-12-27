using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The questions asked on the wishes (proto/voyager/trips/v1/wish_questions.proto): each method runs a use case of the
/// core, which checks that the caller is a member of the group of the trip, and turns its refusal into a gRPC status.
/// </summary>
/// <param name="answerWishQuestion">Records an answer.</param>
/// <param name="askWishQuestion">Asks a question.</param>
/// <param name="closeWishQuestion">Closes a question.</param>
/// <param name="correctWishAnswer">Corrects an answer of the caller.</param>
/// <param name="correctWishQuestion">Corrects a question of the caller.</param>
/// <param name="deleteWishAnswer">Deletes an answer of the caller.</param>
/// <param name="deleteWishQuestion">Deletes a question of the caller.</param>
/// <param name="reopenWishQuestion">Opens a question again.</param>
/// <param name="logger">
/// Records the changes, by their identifiers, never what the members write: it is personal data.
/// </param>
public sealed partial class WishQuestionGrpcService(
    AnswerWishQuestion answerWishQuestion,
    AskWishQuestion askWishQuestion,
    CloseWishQuestion closeWishQuestion,
    CorrectWishAnswer correctWishAnswer,
    CorrectWishQuestion correctWishQuestion,
    DeleteWishAnswer deleteWishAnswer,
    DeleteWishQuestion deleteWishQuestion,
    ReopenWishQuestion reopenWishQuestion,
    ILogger<WishQuestionGrpcService> logger)
    : WishQuestionService.WishQuestionServiceBase
{
    #region Public Methods

    /// <inheritdoc />
    public override async Task<AnswerWishQuestionResponse> AnswerWishQuestion(
        AnswerWishQuestionRequest request,
        ServerCallContext context)
    {
        var command = new AnswerWishQuestion.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Question(request.QuestionId),
            new WishAnswerId(TripsMessages.NewId(request.AnswerId)),
            request.Text);
        Refusal.ValueOrThrow(await answerWishQuestion.ExecuteAsync(command, context.CancellationToken));
        LogAnswered(logger, command.Question.Value, command.Wish.Value);
        return new AnswerWishQuestionResponse();
    }

    /// <inheritdoc />
    public override async Task<AskWishQuestionResponse> AskWishQuestion(
        AskWishQuestionRequest request,
        ServerCallContext context)
    {
        var command = new AskWishQuestion.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            new WishQuestionId(TripsMessages.NewId(request.QuestionId)),
            request.Text);
        Refusal.ValueOrThrow(await askWishQuestion.ExecuteAsync(command, context.CancellationToken));
        LogAsked(logger, command.Id.Value, command.Wish.Value);
        return new AskWishQuestionResponse();
    }

    /// <inheritdoc />
    public override async Task<CloseWishQuestionResponse> CloseWishQuestion(
        CloseWishQuestionRequest request,
        ServerCallContext context)
    {
        var command = new CloseWishQuestion.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Question(request.QuestionId),
            request.Conclusion);
        Refusal.ValueOrThrow(await closeWishQuestion.ExecuteAsync(command, context.CancellationToken));
        LogClosed(logger, command.Question.Value, command.Wish.Value);
        return new CloseWishQuestionResponse();
    }

    /// <inheritdoc />
    public override async Task<CorrectWishAnswerResponse> CorrectWishAnswer(
        CorrectWishAnswerRequest request,
        ServerCallContext context)
    {
        var command = new CorrectWishAnswer.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Question(request.QuestionId),
            TripsMessages.Answer(request.AnswerId),
            request.Text);
        Refusal.ValueOrThrow(await correctWishAnswer.ExecuteAsync(command, context.CancellationToken));
        LogAnswerCorrected(logger, command.Answer.Value, command.Question.Value);
        return new CorrectWishAnswerResponse();
    }

    /// <inheritdoc />
    public override async Task<CorrectWishQuestionResponse> CorrectWishQuestion(
        CorrectWishQuestionRequest request,
        ServerCallContext context)
    {
        var command = new CorrectWishQuestion.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Question(request.QuestionId),
            request.Text);
        Refusal.ValueOrThrow(await correctWishQuestion.ExecuteAsync(command, context.CancellationToken));
        LogCorrected(logger, command.Question.Value, command.Wish.Value);
        return new CorrectWishQuestionResponse();
    }

    /// <inheritdoc />
    public override async Task<DeleteWishAnswerResponse> DeleteWishAnswer(
        DeleteWishAnswerRequest request,
        ServerCallContext context)
    {
        var command = new DeleteWishAnswer.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Question(request.QuestionId),
            TripsMessages.Answer(request.AnswerId));
        Refusal.ValueOrThrow(await deleteWishAnswer.ExecuteAsync(command, context.CancellationToken));
        LogAnswerDeleted(logger, command.Answer.Value, command.Question.Value);
        return new DeleteWishAnswerResponse();
    }

    /// <inheritdoc />
    public override async Task<DeleteWishQuestionResponse> DeleteWishQuestion(
        DeleteWishQuestionRequest request,
        ServerCallContext context)
    {
        var command = new DeleteWishQuestion.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Question(request.QuestionId));
        Refusal.ValueOrThrow(await deleteWishQuestion.ExecuteAsync(command, context.CancellationToken));
        LogDeleted(logger, command.Question.Value, command.Wish.Value);
        return new DeleteWishQuestionResponse();
    }

    /// <inheritdoc />
    public override async Task<ReopenWishQuestionResponse> ReopenWishQuestion(
        ReopenWishQuestionRequest request,
        ServerCallContext context)
    {
        var command = new ReopenWishQuestion.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.Question(request.QuestionId));
        Refusal.ValueOrThrow(await reopenWishQuestion.ExecuteAsync(command, context.CancellationToken));
        LogReopened(logger, command.Question.Value, command.Wish.Value);
        return new ReopenWishQuestionResponse();
    }

    #endregion Public Methods

    #region Private Methods

    [LoggerMessage(Level = LogLevel.Information, Message = "Answer {AnswerId} corrected on question {QuestionId}")]
    private static partial void LogAnswerCorrected(ILogger logger, Guid answerId, Guid questionId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Answer {AnswerId} deleted from question {QuestionId}")]
    private static partial void LogAnswerDeleted(ILogger logger, Guid answerId, Guid questionId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Question {QuestionId} answered on wish {WishId}")]
    private static partial void LogAnswered(ILogger logger, Guid questionId, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Question {QuestionId} asked on wish {WishId}")]
    private static partial void LogAsked(ILogger logger, Guid questionId, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Question {QuestionId} closed on wish {WishId}")]
    private static partial void LogClosed(ILogger logger, Guid questionId, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Question {QuestionId} corrected on wish {WishId}")]
    private static partial void LogCorrected(ILogger logger, Guid questionId, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Question {QuestionId} deleted from wish {WishId}")]
    private static partial void LogDeleted(ILogger logger, Guid questionId, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Question {QuestionId} reopened on wish {WishId}")]
    private static partial void LogReopened(ILogger logger, Guid questionId, Guid wishId);

    #endregion Private Methods
}
