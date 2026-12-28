using NodaTime;

using Voyager.Core.Maps;
using Voyager.Core.Shared;

namespace Voyager.Core.Tests.Support;

/// <summary>A provider of maps with made-up answers, which counts what it is asked.</summary>
internal sealed class FakeMapProvider : IMapProvider
{
    #region Properties

    /// <summary>The requests that count in the volume of the month.</summary>
    public int Requests { get; private set; }

    public bool IsConfigured { get; set; } = true;

    /// <summary>Whether it does not answer.</summary>
    public bool IsDown { get; set; }

    public string Name => "Example Maps";

    public IReadOnlyList<MapNotice> Notices { get; set; } = [];

    public IReadOnlyList<FoundPlace> Places { get; set; } = [];

    /// <summary>The last text searched.</summary>
    public string? Searched { get; private set; }

    public string TermsAddress => "https://example.org/terms";

    public MapTile Tile { get; set; } = new(new byte[] { 1, 2, 3 }, Duration.FromHours(1));

    #endregion Properties

    #region Public Methods

    public Task<Result<MapTile>> GetTileAsync(MapTileAddress address, string language, CancellationToken cancellationToken)
    {
        Requests++;
        return Task.FromResult(IsDown ? Result.Failure<MapTile>(MapsErrors.ProviderUnavailable) : Result.Success(Tile));
    }

    public Task<IReadOnlyList<MapNotice>> ListNoticesAsync(CancellationToken cancellationToken)
    {
        Requests++;
        return Task.FromResult(Notices);
    }

    public Task<Result<IReadOnlyList<FoundPlace>>> SearchPlacesAsync(
        string text,
        string language,
        CancellationToken cancellationToken)
    {
        Requests++;
        Searched = text;
        return Task.FromResult(
            IsDown ? Result.Failure<IReadOnlyList<FoundPlace>>(MapsErrors.ProviderUnavailable) : Result.Success(Places));
    }

    #endregion Public Methods
}
