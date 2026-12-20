using AwesomeAssertions;

using Grpc.Core;

using Voyager.Contracts.Accounts.V1;
using Voyager.Contracts.Trips.V1;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The trips and their travelers need the database: without one, the server does not serve them, but still tells the
/// caller who they are.
/// </summary>
[TestClass]
public sealed class TripsStartupTests
{
    #region Public Methods

    [TestMethod]
    public async Task GetMyAccount_WithoutDatabase_IsServed()
    {
        using var factory = new GroupServerFactory();

        var response = await new AccountService.AccountServiceClient(factory.CreateChannel()).GetMyAccountAsync(new GetMyAccountRequest());

        response.Groups.Should().NotBeEmpty();
    }

    [TestMethod]
    public async Task ListMyTravelers_WithoutDatabase_IsNotServed()
    {
        using var factory = new GroupServerFactory();

        var call = async () => await new TravelerService.TravelerServiceClient(factory.CreateChannel())
            .ListMyTravelersAsync(new ListMyTravelersRequest());

        (await call.Should().ThrowAsync<RpcException>()).Which.StatusCode.Should().Be(StatusCode.Unimplemented);
    }

    [TestMethod]
    public async Task ListTrips_WithoutDatabase_IsNotServed()
    {
        using var factory = new GroupServerFactory();

        var call = async () => await new TripService.TripServiceClient(factory.CreateChannel())
            .ListTripsAsync(new ListTripsRequest { GroupId = TripsServer.DevelopmentGroup });

        (await call.Should().ThrowAsync<RpcException>()).Which.StatusCode.Should().Be(StatusCode.Unimplemented);
    }

    #endregion Public Methods
}
