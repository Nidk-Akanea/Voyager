using Voyager.Core.Shared;

namespace Voyager.Core.Maps;

/// <summary>The language the names on a map are asked in.</summary>
internal static class MapLanguage
{
    #region Fields

    private const int LENGTH = 2;

    #endregion Fields

    #region Public Methods

    /// <summary>Checks a language.</summary>
    /// <param name="language">The two letters of ISO 639-1, such as <c>fr</c>.</param>
    /// <returns>Nothing, or why it is refused.</returns>
    public static Result<Unit> Check(string? language) =>
        language is { Length: LENGTH } && language.All(char.IsAsciiLetterLower)
            ? Result.Success()
            : Result.Failure<Unit>(MapsErrors.LanguageMalformed);

    #endregion Public Methods
}
