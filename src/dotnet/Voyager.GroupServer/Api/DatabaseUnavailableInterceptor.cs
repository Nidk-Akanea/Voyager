using System.Data.Common;

using Grpc.Core;
using Grpc.Core.Interceptors;

namespace Voyager.GroupServer.Api;

/// <summary>
/// Answers UNAVAILABLE when the database does not answer during a call, so that the app says the server does not
/// respond, and nothing is kept waiting (spec of the trip and its travelers, "Partout", rule 1). The request may have
/// been done all the same, if the connection broke while it was being kept: sending it again is safe, since a creation
/// sent again creates nothing more, and a deletion sent again answers NOT_FOUND. Any other failure stays what it is: a
/// bug, which gRPC answers without its details.
/// </summary>
/// <remarks>
/// Unary calls only: no service of the server streams yet. A streaming one that uses the database needs the same handling.
/// </remarks>
/// <param name="logger">Records that the database did not answer.</param>
public sealed partial class DatabaseUnavailableInterceptor(ILogger<DatabaseUnavailableInterceptor> logger) : Interceptor
{
    #region Fields

    /// <summary>The message of the status, for developers.</summary>
    public const string MESSAGE = "The database of the server does not answer: the request may not have been done, and sending it again is safe.";

    #endregion Fields

    #region Private Methods

    // The type of the failure only: the message of a database exception may quote a host or a value.
    [LoggerMessage(Level = LogLevel.Warning, Message = "A call to {Method} failed: the database did not answer ({ExceptionType})")]
    private static partial void LogDatabaseUnavailable(ILogger logger, string method, string exceptionType);

    // A failure to reach the database, or one that may pass by itself, is transient; EF Core wraps it in its own exceptions.
    private static DbException? TransientCause(Exception exception)
    {
        for (var current = exception; current is not null; current = current.InnerException)
        {
            if (current is DbException { IsTransient: true } transient)
            {
                return transient;
            }
        }

        return null;
    }

    #endregion Private Methods

    #region Public Methods

    /// <inheritdoc />
    public override async Task<TResponse> UnaryServerHandler<TRequest, TResponse>(
        TRequest request,
        ServerCallContext context,
        UnaryServerMethod<TRequest, TResponse> continuation)
    {
        try
        {
            return await continuation(request, context);
        }
        catch (Exception exception) when (exception is not RpcException && TransientCause(exception) is { } cause)
        {
            LogDatabaseUnavailable(logger, context.Method, cause.GetType().Name);
            throw new RpcException(new Status(StatusCode.Unavailable, MESSAGE));
        }
    }

    #endregion Public Methods
}
