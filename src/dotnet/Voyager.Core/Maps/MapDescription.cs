namespace Voyager.Core.Maps;

/// <summary>What to show with a map.</summary>
/// <param name="Copyright">The copyright of the provider, always shown.</param>
/// <param name="TermsAddress">The full address of the page of its terms and of its suppliers, which the copyright leads to.</param>
/// <param name="Notices">Whom else to name, where the map shows what they own.</param>
public sealed record MapDescription(string Copyright, string TermsAddress, IReadOnlyList<MapNotice> Notices);
