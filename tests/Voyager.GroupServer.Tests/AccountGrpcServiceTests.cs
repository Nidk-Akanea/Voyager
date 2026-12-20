using AwesomeAssertions;

using Voyager.Contracts.Accounts.V1;
using Voyager.GroupServer.Authentication;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The account of the caller and its groups (proto/voyager/accounts/v1/accounts.proto), which the app needs to name the
/// group of each call about trips (ADR-0020, decision 2).
/// </summary>
[TestClass]
public sealed class AccountGrpcServiceTests
{
    #region Public Methods

    [TestMethod]
    public async Task GetMyAccount_DevelopmentIdentityWithoutDatabase_ReturnsTheAccountItsNameAndTheDevelopmentGroup()
    {
        using var factory = new GroupServerFactory();

        var response = await new AccountService.AccountServiceClient(factory.CreateChannel()).GetMyAccountAsync(new GetMyAccountRequest());

        response.AccountId.Should().Be(TripsServer.Id(DevelopmentIdentity.AccountId));
        response.DisplayName.Should().Be("Traveler A");
        response.Groups.Select(group => group.GroupId).Should().Equal(TripsServer.DevelopmentGroup);
    }

    #endregion Public Methods
}
