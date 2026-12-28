using System.Diagnostics;
using System.Net;
using System.Net.Http.Headers;
using System.Text;

using AwesomeAssertions;

using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

using NodaTime;

using Voyager.Core.Maps;
using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;

namespace Voyager.Maps.Here.Tests;

/// <summary>
/// What the adapter asks HERE and how it reads its answers. The answers are made up: none of HERE's data is in the
/// repository (ADR-0021, decision 10), and no test calls HERE.
/// </summary>
[TestClass]
public sealed class HereMapProviderTests : IDisposable
{
    #region Fields

    // Not a key: it only has to be found in the addresses, and nowhere else.
    private const string FAKE_KEY = "fake key&1";

    private const string NOTICES =
        """
        {
          "copyrights": {
            "in": [
              {
                "label": "Example Roads", "copyrightText": "Example Roads", "minLevel": 0, "maxLevel": 20,
                "boundingBoxes": [{ "west": -10, "south": 40, "east": 10, "north": 50 }]
              },
              { "label": "HERE", "minLevel": 0, "maxLevel": 20 }
            ],
            "sat": [{ "label": "Example Images", "minLevel": 3, "maxLevel": 18, "boundingBoxes": [] }]
          },
          "resources": {
            "base": { "styles": { "explore.day": ["in"], "explore.satellite.day": ["in", "sat"], "other": ["unknown"] } }
          }
        }
        """;

    private static readonly MapTileAddress _streets = MapTileAddress.Create(MapStyle.Streets, 9, 251, 178).Value;
    private static readonly MapTileAddress _satellite = MapTileAddress.Create(MapStyle.Satellite, 9, 251, 178).Value;

    private readonly FakeHere _here = new();
    private readonly ListLogger _logger = new();

    #endregion Fields

    #region Public Methods

    public void Dispose() => _here.Dispose();

    [TestMethod]
    [DataRow(null)]
    [DataRow("")]
    [DataRow("  ")]
    public void IsConfigured_WithoutKey_IsFalse(string? key)
    {
        using var provider = CreateProvider(key);

        provider.IsConfigured.Should().BeFalse();
    }

    [TestMethod]
    public async Task GetTile_Streets_AsksForItAndSaysHowLongToKeepIt()
    {
        _here.Answer = () => Image(TimeSpan.FromHours(2));
        using var provider = CreateProvider();

        var tile = (await provider.GetTileAsync(_streets, "fr", CancellationToken.None)).ShouldSucceed();

        tile.Content.ToArray().Should().Equal(1, 2, 3);
        tile.KeepFor.Should().Be(Duration.FromHours(2));
        _here.Asked.Should().Equal(
            "https://maps.hereapi.com/v3/base/mc/9/251/178/png8?style=explore.day&size=512&lang=fr&apiKey=fake%20key%261");
    }

    [TestMethod]
    [DataRow(30 * 24, 24, DisplayName = "a day at most")]
    [DataRow(null, 0, DisplayName = "not at all when HERE does not say")]
    public async Task GetTile_Streets_KeepsNoLongerThanHereAllows(int? allowedHours, int expectedHours)
    {
        _here.Answer = () => Image(allowedHours is { } hours ? TimeSpan.FromHours(hours) : null);
        using var provider = CreateProvider();

        var tile = (await provider.GetTileAsync(_streets, "fr", CancellationToken.None)).ShouldSucceed();

        tile.KeepFor.Should().Be(Duration.FromHours(expectedHours));
    }

    [TestMethod]
    public async Task GetTile_Satellite_IsNeverKept()
    {
        _here.Answer = () => Image(TimeSpan.FromHours(2));
        using var provider = CreateProvider();

        var tile = (await provider.GetTileAsync(_satellite, "en", CancellationToken.None)).ShouldSucceed();

        tile.KeepFor.Should().Be(Duration.Zero);
        _here.Asked.Should().ContainSingle().Which
            .Should().Contain("/9/251/178/jpeg?style=explore.satellite.day&").And.Contain("lang=en");
    }

    [TestMethod]
    public async Task SearchPlaces_GivesThePlacesInTheirOrderAndLeavesOutWhatIsIncomplete()
    {
        _here.Answer = () => Json(
            """
            {
              "items": [
                {
                  "title": "Exampleville", "address": { "label": "Exampleville, Exampleland" },
                  "position": { "lat": 47.65432109, "lng": -2.75 },
                  "mapView": { "west": -2.8, "south": 47.6, "east": -2.7, "north": 47.7 }
                },
                { "title": "Example Museum", "position": { "lat": 10, "lng": 20 } },
                { "title": "Nowhere" },
                { "position": { "lat": 1, "lng": 2 } },
                { "title": "Off the Earth", "position": { "lat": 91, "lng": 0 } }
              ]
            }
            """);
        using var provider = CreateProvider();

        var places = (await provider.SearchPlacesAsync("Café & plage", "fr", CancellationToken.None)).ShouldSucceed();

        places.Should().Equal(
            new FoundPlace(
                "Exampleville, Exampleland",
                GeoPoint.TryCreate(47.654321m, -2.75m)!,
                new GeoArea(47.6m, -2.8m, 47.7m, -2.7m)),
            new FoundPlace("Example Museum", GeoPoint.TryCreate(10, 20)!, Area: null));
        _here.Asked.Should().ContainSingle().Which.Should().StartWith(
            "https://geocode.search.hereapi.com/v1/geocode?q=Caf%C3%A9%20%26%20plage&limit=5&lang=fr&");
    }

    [TestMethod]
    [DataRow("{}")]
    [DataRow("{\"items\": []}")]
    public async Task SearchPlaces_NothingFound_GivesNone(string answer)
    {
        _here.Answer = () => Json(answer);
        using var provider = CreateProvider();

        (await provider.SearchPlacesAsync("nowhere", "fr", CancellationToken.None)).ShouldSucceed().Should().BeEmpty();
    }

    [TestMethod]
    [DataRow(HttpStatusCode.Unauthorized)]
    [DataRow(HttpStatusCode.TooManyRequests)]
    [DataRow(HttpStatusCode.ServiceUnavailable)]
    [DataRow(HttpStatusCode.Redirect)]
    public async Task EveryRequest_Refused_IsUnavailableAskedOnceAndLoggedWithoutPersonalData(HttpStatusCode status)
    {
        _here.Answer = () => new HttpResponseMessage(status);
        using var provider = CreateProvider();

        (await provider.GetTileAsync(_streets, "fr", CancellationToken.None)).ShouldFailWith(MapsErrors.ProviderUnavailable);
        (await provider.SearchPlacesAsync("secret", "fr", CancellationToken.None))
            .ShouldFailWith(MapsErrors.ProviderUnavailable);

        _here.Asked.Should().HaveCount(2, "a request counts: it is never sent again by itself");
        ShouldLogOnly(2, $"{(int)status}");
    }

    [TestMethod]
    [DataRow("no network")]
    [DataRow("too slow")]
    [DataRow("not JSON")]
    [DataRow("another JSON")]
    public async Task SearchPlaces_NoReadableAnswer_IsUnavailable(string failure)
    {
        _here.Answer = failure switch
        {
            "no network" => () => throw new HttpRequestException("secret"),
            "too slow" => () => throw new TaskCanceledException("secret"),
            "not JSON" => () => Json("<html>secret</html>"),
            _ => () => Json("{\"items\": \"secret\"}"),
        };
        using var provider = CreateProvider();

        (await provider.SearchPlacesAsync("secret", "fr", CancellationToken.None))
            .ShouldFailWith(MapsErrors.ProviderUnavailable);

        ShouldLogOnly(1, "Exception");
    }

    [TestMethod]
    public async Task GetTile_CallerGone_StopsWithoutLogging()
    {
        using var gone = new CancellationTokenSource();
        await gone.CancelAsync();
        using var provider = CreateProvider();

        var call = async () => await provider.GetTileAsync(_streets, "fr", gone.Token);

        await call.Should().ThrowAsync<OperationCanceledException>();
        _logger.Lines.Should().BeEmpty();
    }

    [TestMethod]
    public async Task ListNotices_ReadsThoseOfEachMap_AndSharesNoAnswer()
    {
        _here.Answer = () => Json(NOTICES);
        using var provider = CreateProvider();

        var notices = await provider.ListNoticesAsync(CancellationToken.None);

        notices.Select(notice => (notice.Label, notice.Style, notice.MinimumZoom, notice.MaximumZoom)).Should().Equal(
            ("Example Roads", MapStyle.Streets, 0, 20),
            ("Example Roads", MapStyle.Satellite, 0, 20),
            ("Example Images", MapStyle.Satellite, 3, 18));
        notices[0].Areas.Should().Equal(new GeoArea(40, -10, 50, 10));

        await provider.ListNoticesAsync(CancellationToken.None);
        _here.Asked.Should().HaveCount(2);
    }

    [TestMethod]
    public async Task ListNotices_HereDown_GivesNone()
    {
        _here.Answer = () => new HttpResponseMessage(HttpStatusCode.ServiceUnavailable);
        using var provider = CreateProvider();

        (await provider.ListNoticesAsync(CancellationToken.None)).Should().BeEmpty();
    }

    // The real handler of the server, on a request that fails at once: .NET would trace it all the same.
    [TestMethod]
    public async Task Requests_AreNeverTraced()
    {
        var traced = new List<string>();
        using var listener = new ActivityListener
        {
            ShouldListenTo = source => source.Name.StartsWith("System.Net.Http", StringComparison.Ordinal),
            Sample = (ref ActivityCreationOptions<ActivityContext> _) => ActivitySamplingResult.AllDataAndRecorded,
            ActivityStarted = activity => traced.Add(activity.OperationName),
        };
        ActivitySource.AddActivityListener(listener);

        using var ordinary = new HttpClient();
        await FailAsync(ordinary);
        traced.Should().NotBeEmpty("the listener sees the requests of an ordinary client");
        traced.Clear();

        using var silent = new HttpClient(HereMapProvider.CreateHandler());
        await FailAsync(silent);
        traced.Where(name => name.Contains("HttpRequestOut", StringComparison.Ordinal)).Should().BeEmpty();
    }

    #endregion Public Methods

    #region Private Methods

    private static async Task FailAsync(HttpClient client)
    {
        // Port 1 of this machine: nothing listens there.
        var call = async () => await client.GetAsync(new Uri("http://127.0.0.1:1/secret"));
        await call.Should().ThrowAsync<HttpRequestException>();
    }

    private static HttpResponseMessage Image(TimeSpan? maxAge)
    {
        var answer = new HttpResponseMessage(HttpStatusCode.OK) { Content = new ByteArrayContent([1, 2, 3]) };
        answer.Headers.CacheControl = maxAge is null ? null : new CacheControlHeaderValue { MaxAge = maxAge };
        return answer;
    }

    private static HttpResponseMessage Json(string content) =>
        new(HttpStatusCode.OK) { Content = new StringContent(content, Encoding.UTF8, "application/json") };

    private HereMapProvider CreateProvider(string? key = FAKE_KEY) =>
        new(Options.Create(new HereOptions { ApiKey = key }), _logger, _here);

    private void ShouldLogOnly(int count, string cause)
    {
        _logger.Lines.Should().HaveCount(count).And.OnlyContain(line => line.Contains(cause));
        _logger.Lines.Should().NotContain(line =>
            line.Contains("secret") || line.Contains("251") || line.Contains("fake") || line.Contains("http"));
    }

    #endregion Private Methods

    #region Types

    // HERE, seen from the adapter.
    private sealed class FakeHere : HttpMessageHandler
    {
        public Func<HttpResponseMessage> Answer { get; set; } = () => Json("{}");

        public List<string> Asked { get; } = [];

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            cancellationToken.ThrowIfCancellationRequested();
            Asked.Add(request.RequestUri!.AbsoluteUri);
            return Task.FromResult(Answer());
        }
    }

    private sealed class ListLogger : ILogger<HereMapProvider>
    {
        public List<string> Lines { get; } = [];

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter) =>
            Lines.Add($"{formatter(state, exception)}{exception}");
    }

    #endregion Types
}
