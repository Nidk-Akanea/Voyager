using Voyager.Core.Shared;

namespace Voyager.Core.Maps;

/// <summary>
/// A place a search found. It only brings the map there: nothing of it is kept (ADR-0021, decision 7).
/// </summary>
/// <param name="Label">What to call it, with its region or its country.</param>
/// <param name="Point">Where it is.</param>
/// <param name="Area">What to show of it, for a town or a region; null for a mere point.</param>
public sealed record FoundPlace(string Label, GeoPoint Point, GeoArea? Area)
{
    /// <summary>The name of the type, and nothing of what it holds: what someone searched is personal data.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(FoundPlace);
}
