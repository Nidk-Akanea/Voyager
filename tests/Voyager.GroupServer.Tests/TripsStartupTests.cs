using AwesomeAssertions;

using Grpc.AspNetCore.Server;
using Grpc.Core;

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

using Voyager.Contracts.Accounts.V1;
using Voyager.Contracts.Trips.V1;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The trips, their travelers and their wishes need the database: without one, the server does not serve them, but still
/// tells the caller who they are. Whatever it serves, it serves to signed-in callers only.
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

    [TestMethod]
    public async Task ListWishes_WithoutDatabase_IsNotServed()
    {
        using var factory = new GroupServerFactory();

        var call = async () => await new WishService.WishServiceClient(factory.CreateChannel())
            .ListWishesAsync(new ListWishesRequest { TripId = TripsServer.NewId() });

        (await call.Should().ThrowAsync<RpcException>()).Which.StatusCode.Should().Be(StatusCode.Unimplemented);
    }

    [TestMethod]
    public async Task GetWishBoard_WithoutDatabase_IsNotServed()
    {
        using var factory = new GroupServerFactory();

        var call = async () => await new WishBoardService.WishBoardServiceClient(factory.CreateChannel())
            .GetWishBoardAsync(new GetWishBoardRequest { TripId = TripsServer.NewId() });

        (await call.Should().ThrowAsync<RpcException>()).Which.StatusCode.Should().Be(StatusCode.Unimplemented);
    }

    [TestMethod]
    public void Services_WithADatabase_AllAskForASignedInCaller()
    {
        using var factory = new GroupServerFactory(connectionString: TripsServer.UNREACHABLE_DATABASE);
        _ = factory.Server;

        var methods = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .Where(endpoint => endpoint.Metadata.GetMetadata<GrpcMethodMetadata>() is not null)
            .ToList();

        methods.Should().Contain(endpoint => endpoint.DisplayName!.Contains("TripPictureService", StringComparison.Ordinal));
        methods.Should().Contain(endpoint => endpoint.DisplayName!.Contains("WishService", StringComparison.Ordinal));
        methods.Should().Contain(endpoint => endpoint.DisplayName!.Contains("WishBoardService", StringComparison.Ordinal));
        methods.Should().Contain(endpoint => endpoint.DisplayName!.Contains("WishQuestionService", StringComparison.Ordinal));
        methods.Should().Contain(endpoint => endpoint.DisplayName!.Contains("WishLinkService", StringComparison.Ordinal));
        methods.Should().Contain(endpoint => endpoint.DisplayName!.Contains("WishImageService", StringComparison.Ordinal));
        methods.Should()
            .Contain(endpoint => endpoint.DisplayName!.Contains("WishAttachmentService", StringComparison.Ordinal));
        methods.Should().Contain(endpoint => endpoint.DisplayName!.Contains("MapService", StringComparison.Ordinal));
        methods.Where(endpoint => endpoint.Metadata.GetMetadata<IAuthorizeData>() is null)
            .Select(endpoint => endpoint.DisplayName)
            .Should().BeEmpty();
    }

    #endregion Public Methods
}
