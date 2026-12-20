using Grpc.Core;

using Voyager.Core.Shared;
using Voyager.GroupServer.Authentication;

namespace Voyager.GroupServer.Api;

/// <summary>
/// Who makes a call: the account the authentication signed in. The services are mapped with <c>RequireAuthorization</c>,
/// so a call that reaches them is signed in.
/// </summary>
internal static class Caller
{
    #region Public Methods

    /// <summary>The account that makes a call.</summary>
    /// <param name="context">The call.</param>
    /// <returns>The account.</returns>
    /// <exception cref="RpcException">UNAUTHENTICATED: the call carries no account, which the authorization prevents.</exception>
    public static UserId Of(ServerCallContext context)
    {
        var subject = context.GetHttpContext().User.FindFirst(SignedInAccount.SUBJECT_CLAIM)?.Value;
        return Guid.TryParse(subject, out var account)
            ? new UserId(account)
            : throw new RpcException(new Status(
                StatusCode.Unauthenticated,
                $"The call is not signed in: its '{SignedInAccount.SUBJECT_CLAIM}' claim is missing or is not a UUID."));
    }

    #endregion Public Methods
}
