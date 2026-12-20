using AwesomeAssertions;

using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.GroupServer.Api;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// A call that finds the database silent answers UNAVAILABLE: the app says the server does not respond, and may send the
/// call again (spec of the trip and its travelers, "Partout", rule 1).
/// </summary>
[TestClass]
public sealed class DatabaseUnavailableInterceptorTests
{
    #region Public Methods

    [TestMethod]
    public async Task ListMyTravelers_DatabaseThatRefusesConnections_IsUnavailable()
    {
        // The real storage this time, in PostgreSQL, which nothing answers for.
        using var factory = new GroupServerFactory(connectionString: TripsServer.UNREACHABLE_DATABASE);

        var call = async () => await new TravelerService.TravelerServiceClient(factory.CreateChannel())
            .ListMyTravelersAsync(new ListMyTravelersRequest());

        var exception = (await call.Should().ThrowAsync<RpcException>()).Which;
        exception.StatusCode.Should().Be(StatusCode.Unavailable);
        exception.Status.Detail.Should().Be(DatabaseUnavailableInterceptor.MESSAGE);
    }

    [TestMethod]
    public async Task CreateTrip_DatabaseThatRefusesConnections_IsUnavailable()
    {
        using var factory = new GroupServerFactory(connectionString: TripsServer.UNREACHABLE_DATABASE);

        var call = async () => await new TripService.TripServiceClient(factory.CreateChannel()).CreateTripAsync(new CreateTripRequest
        {
            TripId = TripsServer.NewId(),
            GroupId = TripsServer.DevelopmentGroup,
            Name = "Lisbon in spring",
        });

        (await call.Should().ThrowAsync<RpcException>()).Which.StatusCode.Should().Be(StatusCode.Unavailable);
    }

    #endregion Public Methods
}
