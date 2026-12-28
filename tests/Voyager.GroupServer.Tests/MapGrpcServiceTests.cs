using AwesomeAssertions;

using Google.Type;

using Grpc.Core;

using Microsoft.Extensions.DependencyInjection;

using NodaTime;
using NodaTime.Testing;

using Voyager.Contracts.Maps.V1;
using Voyager.Core.Maps;
using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.GroupServer.Api;

using static Voyager.GroupServer.Tests.TripsServer;

using CoreFoundPlace = Voyager.Core.Maps.FoundPlace;
using CoreMapNotice = Voyager.Core.Maps.MapNotice;
using CoreMapStyle = Voyager.Core.Maps.MapStyle;
using MapNotice = Voyager.Contracts.Maps.V1.MapNotice;
using MapStyle = Voyager.Contracts.Maps.V1.MapStyle;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The maps over gRPC (proto/voyager/maps/v1/maps.proto), with a made-up provider: each call reaches its use case, and the
/// messages and the refusals say what the core did. The rules themselves are tested in Voyager.Core.Tests.
/// </summary>
[TestClass]
public sealed class MapGrpcServiceTests
{
    #region Public Methods

    [TestMethod]
    public async Task GetMap_SaysWhomToName()
    {
        using var server = new MapsServer();
        server.Provider.Notices =
            [new CoreMapNotice("Example Images", CoreMapStyle.Satellite, 3, 18, [new GeoArea(-10, 170, 10, -170)])];

        var map = await server.Maps.GetMapAsync(new GetMapRequest());

        map.Copyright.Should().Be("© 2026 Example Maps");
        map.TermsAddress.Should().Be("https://example.org/terms");
        map.Notices.Should().Equal(new MapNotice
        {
            Label = "Example Images",
            Style = MapStyle.Satellite,
            MinimumZoom = 3,
            MaximumZoom = 18,
            Areas = { Area(-10, 170, 10, -170) },
        });
    }

    [TestMethod]
    [DataRow(MapStyle.Streets)]
    [DataRow(MapStyle.Satellite)]
    public async Task GetMapTile_GivesTheImageAndHowLongToKeepIt(MapStyle style)
    {
        using var server = new MapsServer();
        server.Provider.Tile = new MapTile(new byte[] { 7, 8 }, Duration.FromMinutes(90));

        var tile = await server.Maps.GetMapTileAsync(Tile(style));

        tile.Content.ToByteArray().Should().Equal(7, 8);
        tile.KeepFor.ToTimeSpan().Should().Be(TimeSpan.FromMinutes(90));
    }

    [TestMethod]
    public async Task SearchPlaces_GivesThePlaces()
    {
        using var server = new MapsServer();
        server.Provider.Places =
        [
            new CoreFoundPlace("Exampleville", GeoPoint.TryCreate(47.65m, -2.75m)!, new GeoArea(47.6m, -2.8m, 47.7m, -2.7m)),
            new CoreFoundPlace("Example Museum", GeoPoint.TryCreate(0, 0)!, Area: null),
        ];

        var answer = await server.Maps.SearchPlacesAsync(new() { Text = "Example", Language = "fr" });

        answer.Places.Should().Equal(
            new Contracts.Maps.V1.FoundPlace
            {
                Label = "Exampleville",
                Point = new LatLng { Latitude = 47.65, Longitude = -2.75 },
                Area = Area(47.6, -2.8, 47.7, -2.7),
            },
            new Contracts.Maps.V1.FoundPlace { Label = "Example Museum", Point = new LatLng() });
    }

    [TestMethod]
    public async Task EveryCall_InvalidRequest_IsRefusedOnTheField()
    {
        using var server = new MapsServer();

        (await ShouldBeRefusedAsync(
            async () => await server.Maps.GetMapTileAsync(Tile(MapStyle.Unspecified)),
            StatusCode.InvalidArgument,
            "TILE_MALFORMED")).Metadata.Should().Contain(Refusal.FIELD_METADATA, "tile");
        (await ShouldBeRefusedAsync(
            async () => await server.Maps.SearchPlacesAsync(new() { Language = "fr" }),
            StatusCode.InvalidArgument,
            "SEARCH_REQUIRED")).Metadata.Should().Contain(Refusal.FIELD_METADATA, "search");
    }

    [TestMethod]
    public async Task EveryCall_ProviderDown_IsRefusedAsAMissingMapNotAsAMissingServer()
    {
        using var server = new MapsServer();
        server.Provider.IsDown = true;

        await ShouldBeRefusedAsync(
            async () => await server.Maps.GetMapTileAsync(Tile(MapStyle.Streets)),
            StatusCode.FailedPrecondition,
            "MAP_PROVIDER_UNAVAILABLE");
    }

    [TestMethod]
    public async Task GetMapTile_LimitOfTheHostReached_IsRefused()
    {
        using var server = new MapsServer(monthlyTiles: 1);
        await server.Maps.GetMapTileAsync(Tile(MapStyle.Streets));

        await ShouldBeRefusedAsync(
            async () => await server.Maps.GetMapTileAsync(Tile(MapStyle.Streets)),
            StatusCode.FailedPrecondition,
            "MAP_VOLUME_USED_UP");
        await ShouldBeRefusedAsync(
            async () => await server.Maps.GetMapAsync(new GetMapRequest()),
            StatusCode.FailedPrecondition,
            "MAP_VOLUME_USED_UP");
    }

    // The provider of the server itself, which has no key: nothing is ever asked from HERE.
    [TestMethod]
    public async Task GetMap_ServerWithoutKey_SaysItIsNotConfigured()
    {
        using var factory = new GroupServerFactory(
            connectionString: UNREACHABLE_DATABASE,
            configureServices: services => services.AddSingleton<IMapUsage>(new InMemoryMapUsage()));
        using var channel = factory.CreateChannel();

        await ShouldBeRefusedAsync(
            async () => await new MapService.MapServiceClient(channel).GetMapAsync(new GetMapRequest()),
            StatusCode.FailedPrecondition,
            "MAPS_NOT_CONFIGURED");
    }

    [TestMethod]
    public void Limits_ByDefault_AreUnderTheFreeVolumeOfHere()
    {
        using var factory = new GroupServerFactory(connectionString: UNREACHABLE_DATABASE);

        var limits = factory.Services.GetRequiredService<MapLimits>();

        limits.MonthlyTiles.Should().BeInRange(1, 29_999);
        limits.MonthlySearches.Should().BeInRange(1, 4_999);
    }

    [TestMethod]
    public void Startup_NegativeLimit_StopsTheServer()
    {
        using var factory = new GroupServerFactory(configureServices: services =>
            services.Configure<MapsOptions>(options => options.MonthlyTiles = -1));

        factory.StartupFailure().Message.Should().Contain("Voyager:Maps:MonthlyTiles");
    }

    #endregion Public Methods

    #region Private Methods

    private static MapArea Area(double south, double west, double north, double east) => new()
    {
        SouthWest = new LatLng { Latitude = south, Longitude = west },
        NorthEast = new LatLng { Latitude = north, Longitude = east },
    };

    private static GetMapTileRequest Tile(MapStyle style) =>
        new() { Style = style, Zoom = 9, Column = 251, Row = 178, Language = "fr" };

    #endregion Private Methods

    #region Types

    // The group server with a made-up provider of maps, and the count of the requests in memory.
    private sealed class MapsServer : IDisposable
    {
        private readonly GroupServerFactory _factory;
        private readonly Grpc.Net.Client.GrpcChannel _channel;

        public MapsServer(int monthlyTiles = 100)
        {
            _factory = new GroupServerFactory(
                clock: new FakeClock(Now),
                connectionString: UNREACHABLE_DATABASE,
                configureServices: services =>
                {
                    services.AddSingleton<IMapProvider>(Provider);
                    services.AddSingleton<IMapUsage>(new InMemoryMapUsage());
                    services.Configure<MapsOptions>(options => options.MonthlyTiles = monthlyTiles);
                });
            _channel = _factory.CreateChannel();
            Maps = new MapService.MapServiceClient(_channel);
        }

        public MapService.MapServiceClient Maps { get; }

        public FakeMapProvider Provider { get; } = new();

        public void Dispose()
        {
            _channel.Dispose();
            _factory.Dispose();
        }
    }

    #endregion Types
}
