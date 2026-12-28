using Voyager.Core.Shared;

namespace Voyager.Core.Maps;

/// <summary>
/// Whom to name on the map, besides the provider, where it shows what they own.
/// </summary>
/// <param name="Label">The name to show.</param>
/// <param name="Style">The map it is for.</param>
/// <param name="MinimumZoom">The first zoom it is for.</param>
/// <param name="MaximumZoom">The last one.</param>
/// <param name="Areas">Where, as areas that may overlap.</param>
public sealed record MapNotice(
    string Label,
    MapStyle Style,
    int MinimumZoom,
    int MaximumZoom,
    IReadOnlyList<GeoArea> Areas);
