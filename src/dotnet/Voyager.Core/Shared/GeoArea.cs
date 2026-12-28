namespace Voyager.Core.Shared;

/// <summary>
/// An area of the Earth between two parallels and two meridians, in degrees (WGS 84). It crosses the antimeridian when its
/// west is greater than its east.
/// </summary>
/// <param name="South">The lowest latitude.</param>
/// <param name="West">The longitude of its western side.</param>
/// <param name="North">The highest latitude.</param>
/// <param name="East">The longitude of its eastern side.</param>
public sealed record GeoArea(decimal South, decimal West, decimal North, decimal East)
{
    /// <summary>The name of the type, and nothing of what it holds: an area someone searched is personal data.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(GeoArea);
}
