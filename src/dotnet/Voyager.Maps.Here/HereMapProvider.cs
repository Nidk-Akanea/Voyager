using System.Net;
using System.Text.Json;

using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

using NodaTime;

using Voyager.Core.Maps;
using Voyager.Core.Shared;

namespace Voyager.Maps.Here;

/// <summary>
/// Asks HERE for the maps and the places (ADR-0021): Raster Tile API v3, Geocoding and Search API v1, and the notices of the
/// Map Image API v3.
/// </summary>
/// <remarks>
/// The addresses of the requests hold the key, the place someone looks at and what they search. So this client is its own,
/// not one of the factory: those are traced, logged and sent again after a failure, which would also count a request twice.
/// Its logs only say which service failed and how.
/// </remarks>
public sealed partial class HereMapProvider : IMapProvider, IDisposable
{
    #region Fields

    // Half the tiles in each direction compared with those of 256 pixels, for the same map.
    private const int TILE_SIZE = 512;
    private const int MAXIMUM_PLACES = 5;
    private const int MAXIMUM_ANSWER_BYTES = 8 * 1024 * 1024;

    // What HERE recommends for the tiles.
    private static readonly Duration _longestKeeping = Duration.FromDays(1);
    private static readonly TimeSpan _timeout = TimeSpan.FromSeconds(10);
    private static readonly JsonSerializerOptions _json = new(JsonSerializerDefaults.Web);

    private readonly HttpClient _client;
    private readonly string _key;
    private readonly ILogger<HereMapProvider> _logger;

    #endregion Fields

    #region Constructors

    /// <summary>Makes the provider the server uses.</summary>
    /// <param name="options">The key.</param>
    /// <param name="logger">Records the failures.</param>
    public HereMapProvider(IOptions<HereOptions> options, ILogger<HereMapProvider> logger)
        : this(options, logger, CreateHandler())
    {
    }

    internal HereMapProvider(
        IOptions<HereOptions> options,
        ILogger<HereMapProvider> logger,
        HttpMessageHandler handler)
    {
        ArgumentNullException.ThrowIfNull(options);

        _key = options.Value.ApiKey?.Trim() ?? string.Empty;
        _logger = logger;
        _client = new HttpClient(handler) { Timeout = _timeout, MaxResponseContentBufferSize = MAXIMUM_ANSWER_BYTES };
    }

    #endregion Constructors

    #region Properties

    /// <inheritdoc />
    public bool IsConfigured => _key.Length > 0;

    /// <inheritdoc />
    public string Name => "HERE";

    /// <inheritdoc />
    public string TermsAddress => "https://legal.here.com/en-gb/terms/general-content-supplier-terms-and-notices";

    #endregion Properties

    #region Public Methods

    /// <inheritdoc />
    public void Dispose() => _client.Dispose();

    /// <inheritdoc />
    public async Task<Result<MapTile>> GetTileAsync(
        MapTileAddress address,
        string language,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(address);

        var format = address.Style == MapStyle.Satellite ? "jpeg" : "png8";
        var tile = await AskAsync(
            HereService.Tiles,
            $"https://maps.hereapi.com/v3/base/mc/{address.Zoom}/{address.Column}/{address.Row}/{format}"
                + $"?style={NameOf(address.Style)}&size={TILE_SIZE}&lang={Uri.EscapeDataString(language)}",
            async (answer, stop) => new MapTile(
                await answer.Content.ReadAsByteArrayAsync(stop),
                address.Style == MapStyle.Satellite ? Duration.Zero : KeepingOf(answer)),
            cancellationToken);
        return tile is null ? Result.Failure<MapTile>(MapsErrors.ProviderUnavailable) : Result.Success(tile);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<MapNotice>> ListNoticesAsync(CancellationToken cancellationToken)
    {
        var answer = await AskAsync(
            HereService.Notices,
            "https://image.maps.hereapi.com/mia/v3/copyright?",
            ReadAsync<CopyrightAnswer>,
            cancellationToken);
        return answer is null ? [] : [.. Enum.GetValues<MapStyle>().SelectMany(style => NoticesOf(answer, style))];
    }

    /// <inheritdoc />
    public async Task<Result<IReadOnlyList<FoundPlace>>> SearchPlacesAsync(
        string text,
        string language,
        CancellationToken cancellationToken)
    {
        var answer = await AskAsync(
            HereService.Search,
            $"https://geocode.search.hereapi.com/v1/geocode?q={Uri.EscapeDataString(text)}&limit={MAXIMUM_PLACES}"
                + $"&lang={Uri.EscapeDataString(language)}",
            ReadAsync<GeocodeAnswer>,
            cancellationToken);
        return answer is null
            ? Result.Failure<IReadOnlyList<FoundPlace>>(MapsErrors.ProviderUnavailable)
            : Result.Success<IReadOnlyList<FoundPlace>>([.. (answer.Items ?? []).Select(ToPlace).OfType<FoundPlace>()]);
    }

    #endregion Public Methods

    #region Internal Methods

    // Without a propagator, .NET makes no trace of the requests: a trace holds their address.
    internal static SocketsHttpHandler CreateHandler() => new()
    {
        ActivityHeadersPropagator = null,
        AllowAutoRedirect = false,
        AutomaticDecompression = DecompressionMethods.All,
        PooledConnectionLifetime = TimeSpan.FromMinutes(15),
        UseCookies = false,
    };

    #endregion Internal Methods

    #region Private Methods

    private static Duration KeepingOf(HttpResponseMessage answer) =>
        answer.Headers.CacheControl is { NoStore: false, NoCache: false, MaxAge: { } allowed }
            ? Duration.Min(Duration.FromTimeSpan(allowed), _longestKeeping)
            : Duration.Zero;

    [LoggerMessage(Level = LogLevel.Warning, Message = "HERE refused a request of {Service}: HTTP {Status}")]
    private static partial void LogRefused(ILogger logger, HereService service, int status);

    [LoggerMessage(Level = LogLevel.Warning, Message = "HERE did not answer a request of {Service} as expected: {Failure}")]
    private static partial void LogFailed(ILogger logger, HereService service, string failure);

    private static string NameOf(MapStyle style) => style switch
    {
        MapStyle.Streets => "explore.day",
        MapStyle.Satellite => "explore.satellite.day",
        _ => throw new ArgumentOutOfRangeException(nameof(style), style, "HERE has no map of this style."),
    };

    private static async ValueTask<T?> ReadAsync<T>(HttpResponseMessage answer, CancellationToken cancellationToken)
        where T : class
    {
        await using var content = await answer.Content.ReadAsStreamAsync(cancellationToken);
        return await JsonSerializer.DeserializeAsync<T>(content, _json, cancellationToken);
    }

    private static GeoArea ToArea(HereBox box) => new(box.South, box.West, box.North, box.East);

    private static FoundPlace? ToPlace(GeocodeItem item) =>
        (item.Address?.Label ?? item.Title) is { Length: > 0 } label
        && item.Position is { } position
        && GeoPoint.TryCreate(position.Lat, position.Lng) is { } point
            ? new FoundPlace(label, point, item.MapView is { } view ? ToArea(view) : null)
            : null;

    // Null when HERE refuses or does not answer.
    private async Task<T?> AskAsync<T>(
        HereService service,
        string address,
        Func<HttpResponseMessage, CancellationToken, ValueTask<T?>> read,
        CancellationToken cancellationToken)
        where T : class
    {
        try
        {
            using var answer = await _client.GetAsync(
                new Uri($"{address}&apiKey={Uri.EscapeDataString(_key)}"),
                cancellationToken);
            if (answer.IsSuccessStatusCode)
            {
                return await read(answer, cancellationToken);
            }

            LogRefused(_logger, service, (int)answer.StatusCode);
        }
        catch (Exception exception)
            when (exception is HttpRequestException or JsonException
                || (exception is OperationCanceledException && !cancellationToken.IsCancellationRequested))
        {
            // The type only: a message may quote the answer.
            LogFailed(_logger, service, exception.GetType().Name);
        }

        return null;
    }

    private IEnumerable<MapNotice> NoticesOf(CopyrightAnswer answer, MapStyle style)
    {
        var sets = answer.Resources?.Base?.Styles?.GetValueOrDefault(NameOf(style)) ?? [];
        return sets
            .SelectMany(set => answer.Copyrights?.GetValueOrDefault(set) ?? [])
            .Where(entry => !string.IsNullOrWhiteSpace(entry.Label) && entry.Label != Name)
            .Select(entry => new MapNotice(
                entry.Label!,
                style,
                entry.MinLevel,
                entry.MaxLevel,
                [.. (entry.BoundingBoxes ?? []).Select(ToArea)]));
    }

    #endregion Private Methods

    #region Types

    // The services of HERE, for the logs.
    private enum HereService
    {
        Tiles,
        Notices,
        Search,
    }

    #endregion Types
}
