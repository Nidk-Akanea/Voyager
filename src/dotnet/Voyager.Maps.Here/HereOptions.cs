namespace Voyager.Maps.Here;

/// <summary>
/// Settings of HERE, read from the "Voyager:Here" configuration section.
/// </summary>
public sealed class HereOptions
{
    #region Fields

    /// <summary>The configuration section holding these settings.</summary>
    public const string SECTION = "Voyager:Here";

    #endregion Fields

    #region Properties

    /// <summary>
    /// The key of the host's HERE account; empty for no maps. A secret (ADR-0021, decision 5): from the user secrets in
    /// development (<c>Voyager:Here:ApiKey</c>) or the secrets of the host (<c>Voyager__Here__ApiKey</c>), never from a file of
    /// the repository.
    /// </summary>
    public string? ApiKey { get; set; }

    #endregion Properties
}
