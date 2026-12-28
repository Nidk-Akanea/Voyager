using AwesomeAssertions;

using NodaTime;
using NodaTime.Testing;

using Voyager.Core.Maps;
using Voyager.Core.Maps.UseCases;
using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;

namespace Voyager.Core.Tests.Maps;

/// <summary>
/// The use cases of the maps: what they refuse before asking the provider, and how they stop at the volume of the month.
/// </summary>
[TestClass]
public sealed class MapUseCasesTests
{
    #region Fields

    // Half an hour before the next month, in UTC: Paris is already in it.
    private readonly FakeClock _clock = new(Instant.FromUtc(2026, 12, 31, 23, 30));
    private readonly FakeMapProvider _provider = new();
    private readonly InMemoryMapUsage _usage = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task GetMap_Available_SaysWhomToNameWithTheYear()
    {
        _provider.Notices = [new MapNotice("Example Images", MapStyle.Satellite, 0, 20, [new GeoArea(-90, -180, 90, 180)])];

        var map = (await GetMapAsync()).ShouldSucceed();

        map.Copyright.Should().Be("© 2026 Example Maps");
        map.TermsAddress.Should().Be("https://example.org/terms");
        map.Notices.Should().Equal(_provider.Notices);
        TilesCounted().Should().Be(1, "whom to name is asked for each device");
    }

    [TestMethod]
    public async Task EveryUseCase_NoProviderConfigured_SaysSoAndCountsNothing()
    {
        _provider.IsConfigured = false;

        (await GetMapAsync()).ShouldFailWith(MapsErrors.NotConfigured);
        (await GetTileAsync()).ShouldFailWith(MapsErrors.NotConfigured);
        (await SearchAsync("Vannes")).ShouldFailWith(MapsErrors.NotConfigured);

        _provider.Requests.Should().Be(0);
        TilesCounted().Should().Be(0);
    }

    [TestMethod]
    public async Task GetMapTile_VolumeUsedUp_SendsNothingMoreUntilTheNextMonth()
    {
        (await GetTileAsync()).ShouldSucceed();
        (await GetTileAsync()).ShouldSucceed();

        (await GetTileAsync()).ShouldFailWith(MapsErrors.VolumeUsedUp);
        (await GetMapAsync()).ShouldFailWith(MapsErrors.VolumeUsedUp);
        _provider.Requests.Should().Be(2, "nothing is sent past the limit");
        (await SearchAsync("Vannes")).ShouldSucceed();

        _clock.Advance(Duration.FromHours(1));
        (await GetMapAsync()).ShouldSucceed();
        (await GetTileAsync()).ShouldSucceed();
        (await GetTileAsync()).ShouldFailWith(MapsErrors.VolumeUsedUp);
    }

    [TestMethod]
    public async Task SearchPlaces_VolumeUsedUp_LeavesTheMapAlone()
    {
        (await SearchAsync("Vannes")).ShouldSucceed();

        (await SearchAsync("Vannes")).ShouldFailWith(MapsErrors.VolumeUsedUp);
        (await GetMapAsync()).ShouldSucceed();
    }

    [TestMethod]
    public async Task GetMapTile_ProviderDown_SaysSoAndStaysCounted()
    {
        _provider.IsDown = true;

        (await GetTileAsync()).ShouldFailWith(MapsErrors.ProviderUnavailable);

        TilesCounted().Should().Be(1, "the provider may count it too");
    }

    [TestMethod]
    [DataRow("")]
    [DataRow("FR")]
    [DataRow("fr-FR")]
    [DataRow("f1")]
    public async Task EveryRequest_NoSuchLanguage_IsRefusedAndSendsNothing(string language)
    {
        (await GetTileAsync(language: language)).ShouldFailWith(MapsErrors.LanguageMalformed);
        (await SearchAsync("Vannes", language)).ShouldFailWith(MapsErrors.LanguageMalformed);

        _provider.Requests.Should().Be(0);
    }

    [TestMethod]
    public async Task GetMapTile_NoSuchTile_IsRefusedAndSendsNothing()
    {
        (await GetTileAsync(zoom: 21)).ShouldFailWith(MapsErrors.TileMalformed);

        _provider.Requests.Should().Be(0);
        TilesCounted().Should().Be(0);
    }

    [TestMethod]
    public async Task SearchPlaces_Text_IsCleanedThenSent()
    {
        _provider.Places = [new FoundPlace("Vannes, Example", GeoPoint.TryCreate(47.6m, -2.8m)!, Area: null)];

        (await SearchAsync("  Vannes\n ")).ShouldSucceed().Should().Equal(_provider.Places);

        _provider.Searched.Should().Be("Vannes");
    }

    [TestMethod]
    [DataRow(null)]
    [DataRow("")]
    [DataRow(" \u200B ")]
    public async Task SearchPlaces_Nothing_IsRefusedAndSendsNothing(string? text)
    {
        (await SearchAsync(text)).ShouldFailWith(MapsErrors.SearchRequired);

        _provider.Requests.Should().Be(0);
    }

    [TestMethod]
    public async Task SearchPlaces_TooLong_IsRefusedAndSendsNothing()
    {
        (await SearchAsync(new string('a', SearchPlaces.MAXIMUM_LENGTH + 1))).ShouldFailWith(MapsErrors.SearchTooLong);
        _provider.Requests.Should().Be(0);

        (await SearchAsync(new string('a', SearchPlaces.MAXIMUM_LENGTH))).ShouldSucceed();
    }

    [TestMethod]
    public void Queries_WrittenAsText_ShowNothingOfWhereNorWhat()
    {
        new SearchPlaces.Query("secret", "fr").ToString().Should().NotContain("secret");
        new GetMapTile.Query(MapStyle.Streets, 9, 256, 177, "fr").ToString().Should().NotContainAny("256", "177");
        new FoundPlace("secret", GeoPoint.TryCreate(1, 2)!, new GeoArea(1, 2, 3, 4)).ToString().Should().NotContain("secret");
        new GeoArea(1, 2, 3, 4).ToString().Should().NotContainAny("1", "2", "3", "4");
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<MapDescription>> GetMapAsync() =>
        new GetMap(_provider, Volume(), _clock).ExecuteAsync(CancellationToken.None);

    private Task<Result<MapTile>> GetTileAsync(int zoom = 9, string language = "fr") =>
        new GetMapTile(_provider, Volume())
            .ExecuteAsync(new(MapStyle.Streets, zoom, 251, 178, language), CancellationToken.None);

    private Task<Result<IReadOnlyList<FoundPlace>>> SearchAsync(string? text, string language = "fr") =>
        new SearchPlaces(_provider, Volume()).ExecuteAsync(new(text, language), CancellationToken.None);

    private int TilesCounted() => _usage.CountOf(new YearMonth(2026, 12), MapUse.Tile);

    // Two tiles and one search a month.
    private MapVolume Volume() => new(_provider, _usage, new MapLimits(MonthlyTiles: 2, MonthlySearches: 1), _clock);

    #endregion Private Methods
}
