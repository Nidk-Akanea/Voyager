using Google.Protobuf;
using Google.Protobuf.WellKnownTypes;
using Google.Rpc;

using Grpc.Core;

using Voyager.Core.Shared;

using GrpcStatus = Grpc.Core.Status;
using RpcStatus = Google.Rpc.Status;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The refusals of the services: a gRPC status with a <c>google.rpc.ErrorInfo</c> whose stable reason the app translates
/// (gRPC rich error model, docs/conventions/grpc.md).
/// </summary>
internal static class Refusal
{
    #region Fields

    /// <summary>The domain of the reasons Voyager gives.</summary>
    public const string ERROR_DOMAIN = "voyager";

    /// <summary>The key of the <c>ErrorInfo</c> metadata that names the refused field of a request.</summary>
    public const string FIELD_METADATA = "field";

    // The trailer that carries the google.rpc.Status with its details.
    private const string STATUS_DETAILS_TRAILER = "grpc-status-details-bin";

    #endregion Fields

    #region Public Methods

    /// <summary>
    /// Makes a refusal.
    /// </summary>
    /// <param name="code">The gRPC status.</param>
    /// <param name="reason">The stable reason, in capitals, such as <c>NAME_REQUIRED</c>.</param>
    /// <param name="message">The message, for developers, in English.</param>
    /// <param name="field">The refused field of the request, or null.</param>
    /// <returns>The exception to throw.</returns>
    public static RpcException Create(StatusCode code, string reason, string message, string? field = null)
    {
        var info = new ErrorInfo { Reason = reason, Domain = ERROR_DOMAIN };
        if (field is not null)
        {
            info.Metadata.Add(FIELD_METADATA, field);
        }

        var details = new RpcStatus { Code = (int)code, Message = message, Details = { Any.Pack(info) } };
        return new RpcException(new GrpcStatus(code, message), new Metadata { { STATUS_DETAILS_TRAILER, details.ToByteArray() } });
    }

    /// <summary>
    /// Makes the refusal of an expected failure of the core.
    /// </summary>
    /// <param name="error">The failure.</param>
    /// <returns>The exception to throw, whose reason is the code of the failure in capitals: <c>name-required</c> gives
    /// <c>NAME_REQUIRED</c>.</returns>
    public static RpcException From(Error error)
    {
        var code = error.Kind switch
        {
            ErrorKind.Invalid => StatusCode.InvalidArgument,
            ErrorKind.NotFound => StatusCode.NotFound,
            ErrorKind.NotAllowed => StatusCode.PermissionDenied,
            ErrorKind.Conflict => StatusCode.AlreadyExists,
            ErrorKind.RuleBroken => StatusCode.FailedPrecondition,
            ErrorKind.Outdated => StatusCode.Aborted,
            _ => throw new ArgumentOutOfRangeException(nameof(error), error.Kind, "An error kind has no gRPC status."),
        };

        var reason = error.Code.ToUpperInvariant().Replace('-', '_');

        // gRPC logs the message of every refused call: it names the reason only, never a value of the request.
        return Create(code, reason, $"The request was refused: {reason}.", error.Field);
    }

    /// <summary>
    /// The value of a success of the core, or its refusal.
    /// </summary>
    /// <typeparam name="T">The type of the value.</typeparam>
    /// <param name="result">The result of a use case.</param>
    /// <returns>The value.</returns>
    /// <exception cref="RpcException">The refusal of the failure, see <see cref="From"/>.</exception>
    public static T ValueOrThrow<T>(Result<T> result) => result.IsSuccess ? result.Value : throw From(result.Error);

    #endregion Public Methods
}
