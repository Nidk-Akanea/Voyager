using System.Globalization;

using Grpc.Core;

using Voyager.Contracts.Accounts.V1;
using Voyager.GroupServer.Authentication;

namespace Voyager.GroupServer.Api;

/// <summary>
/// Tells the caller who they are and which groups they belong to (proto/voyager/accounts/v1/accounts.proto). Until the
/// accounts and the groups have their own domain (ADR-0019), the development account and its group answer.
/// </summary>
/// <param name="accounts">The accounts and groups the server knows.</param>
public sealed class AccountGrpcService(DevelopmentAccounts accounts) : AccountService.AccountServiceBase
{
    #region Public Methods

    /// <inheritdoc />
    public override Task<GetMyAccountResponse> GetMyAccount(GetMyAccountRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var response = new GetMyAccountResponse
        {
            AccountId = ToText(caller.Value),
            DisplayName = accounts.DisplayNameOf(caller),
        };

        response.Groups.AddRange(accounts.GroupsOf(caller).Select(group => new Group { GroupId = ToText(group.Value) }));
        return Task.FromResult(response);
    }

    #endregion Public Methods

    #region Private Methods

    // A UUID as the app writes it: with hyphens.
    private static string ToText(Guid id) => id.ToString("D", CultureInfo.InvariantCulture);

    #endregion Private Methods
}
