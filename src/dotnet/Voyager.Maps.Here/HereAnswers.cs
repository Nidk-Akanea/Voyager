namespace Voyager.Maps.Here;

// The parts Voyager reads of the JSON answers of HERE. Anything may be missing: what is incomplete is left out.

/// <summary>The answer of a search (Geocoding and Search API, <c>/geocode</c>).</summary>
/// <param name="Items">The places found.</param>
internal sealed record GeocodeAnswer(IReadOnlyList<GeocodeItem>? Items);

/// <summary>A place found.</summary>
/// <param name="Title">Its name.</param>
/// <param name="Address">Its address.</param>
/// <param name="Position">Where it is.</param>
/// <param name="MapView">What to show of it.</param>
internal sealed record GeocodeItem(string? Title, GeocodeAddress? Address, GeocodePosition? Position, HereBox? MapView);

/// <summary>The address of a place.</summary>
/// <param name="Label">The whole address, on one line.</param>
internal sealed record GeocodeAddress(string? Label);

/// <summary>A point.</summary>
/// <param name="Lat">The latitude.</param>
/// <param name="Lng">The longitude.</param>
internal sealed record GeocodePosition(decimal Lat, decimal Lng);

/// <summary>An area.</summary>
/// <param name="West">The longitude of its western side.</param>
/// <param name="South">The lowest latitude.</param>
/// <param name="East">The longitude of its eastern side.</param>
/// <param name="North">The highest latitude.</param>
internal sealed record HereBox(decimal West, decimal South, decimal East, decimal North);

/// <summary>The answer of the notices (Map Image API, <c>/copyright</c>).</summary>
/// <param name="Copyrights">The notices, by set.</param>
/// <param name="Resources">Which sets each map needs.</param>
internal sealed record CopyrightAnswer(
    IReadOnlyDictionary<string, IReadOnlyList<CopyrightEntry>>? Copyrights,
    CopyrightResources? Resources);

/// <summary>A notice.</summary>
/// <param name="Label">The name to show.</param>
/// <param name="MinLevel">The first zoom it is for.</param>
/// <param name="MaxLevel">The last one.</param>
/// <param name="BoundingBoxes">Where.</param>
internal sealed record CopyrightEntry(string? Label, int MinLevel, int MaxLevel, IReadOnlyList<HereBox>? BoundingBoxes);

/// <summary>What each kind of image needs.</summary>
/// <param name="Base">The maps.</param>
internal sealed record CopyrightResources(CopyrightStyles? Base);

/// <summary>What each style needs.</summary>
/// <param name="Styles">The sets of notices, by style.</param>
internal sealed record CopyrightStyles(IReadOnlyDictionary<string, IReadOnlyList<string>>? Styles);
