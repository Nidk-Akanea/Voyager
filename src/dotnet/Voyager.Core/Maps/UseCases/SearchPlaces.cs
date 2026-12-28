using Voyager.Core.Shared;

namespace Voyager.Core.Maps.UseCases;

/// <summary>
/// Searches places by their name, to bring the map there: the member then puts the point themselves.
/// </summary>
/// <param name="provider">The provider of the maps.</param>
/// <param name="volume">Counts the searches.</param>
public sealed class SearchPlaces(IMapProvider provider, MapVolume volume)
{
    #region Fields

    /// <summary>The most characters of a search.</summary>
    public const int MAXIMUM_LENGTH = 200;

    #endregion Fields

    #region Public Methods

    /// <summary>Searches the places.</summary>
    /// <param name="query">What to search.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// The places, the most likely first, none when nothing is found; or why the search is refused: nothing to search, a text
    /// too long, no such language, <see cref="MapsErrors.NotConfigured"/>, <see cref="MapsErrors.VolumeUsedUp"/> or
    /// <see cref="MapsErrors.ProviderUnavailable"/>.
    /// </returns>
    public async Task<Result<IReadOnlyList<FoundPlace>>> ExecuteAsync(Query query, CancellationToken cancellationToken)
    {
        var text = CleanText.Clean(query.Text, keepLineBreaks: false);
        if (text.Length is 0 or > MAXIMUM_LENGTH)
        {
            return Refuse(text.Length == 0 ? MapsErrors.SearchRequired : MapsErrors.SearchTooLong);
        }

        var language = MapLanguage.Check(query.Language);
        if (language.IsFailure)
        {
            return Refuse(language.Error);
        }

        var counted = await volume.TakeAsync(MapUse.Search, cancellationToken);
        return counted.IsFailure
            ? Refuse(counted.Error)
            : await provider.SearchPlacesAsync(text, query.Language, cancellationToken);
    }

    #endregion Public Methods

    #region Private Methods

    private static Result<IReadOnlyList<FoundPlace>> Refuse(Error error) =>
        Result.Failure<IReadOnlyList<FoundPlace>>(error);

    #endregion Private Methods

    #region Types

    /// <summary>What to search.</summary>
    /// <param name="Text">What the member typed.</param>
    /// <param name="Language">The language of the answer.</param>
    public sealed record Query(string? Text, string Language)
    {
        /// <summary>The name of the type, and nothing of what it holds: what someone searches is personal data.</summary>
        /// <returns>The name of the type.</returns>
        public override string ToString() => $"{nameof(SearchPlaces)}.{nameof(Query)}";
    }

    #endregion Types
}
