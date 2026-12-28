using Voyager.Core.Shared;

namespace Voyager.Core.Maps;

/// <summary>
/// The expected failures of the maps, with the stable codes the interface translates.
/// </summary>
public static class MapsErrors
{
    #region Fields

    /// <summary>The field of the language of the names.</summary>
    public const string LANGUAGE_FIELD = "language";

    /// <summary>The field of the name of the place to search.</summary>
    public const string SEARCH_FIELD = "search";

    /// <summary>The field of the tile asked for.</summary>
    public const string TILE_FIELD = "tile";

    /// <summary>The language is not two small letters.</summary>
    public static readonly Error LanguageMalformed = new(ErrorKind.Invalid, "language-malformed", LANGUAGE_FIELD);

    /// <summary>The host of the server set up no provider of maps: coordinates can still be typed.</summary>
    public static readonly Error NotConfigured = new(ErrorKind.RuleBroken, "maps-not-configured");

    /// <summary>The provider does not answer, or refused the request.</summary>
    public static readonly Error ProviderUnavailable = new(ErrorKind.RuleBroken, "map-provider-unavailable");

    /// <summary>There is nothing to search.</summary>
    public static readonly Error SearchRequired = new(ErrorKind.Invalid, "search-required", SEARCH_FIELD);

    /// <summary>The name to search is too long.</summary>
    public static readonly Error SearchTooLong = new(ErrorKind.Invalid, "search-too-long", SEARCH_FIELD);

    /// <summary>There is no such tile.</summary>
    public static readonly Error TileMalformed = new(ErrorKind.Invalid, "tile-malformed", TILE_FIELD);

    /// <summary>The server sent as many requests as allowed this month: it sends no other until the next one.</summary>
    public static readonly Error VolumeUsedUp = new(ErrorKind.RuleBroken, "map-volume-used-up");

    #endregion Fields
}
