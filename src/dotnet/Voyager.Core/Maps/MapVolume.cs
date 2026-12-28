using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Maps;

/// <summary>
/// Stops the server before the provider of the maps charges for its requests (ADR-0021, decision 6): every request is
/// counted before it is sent, and none is sent past the limit of the month.
/// </summary>
/// <param name="provider">The provider.</param>
/// <param name="usage">Where the requests are counted.</param>
/// <param name="limits">The most requests in a month.</param>
/// <param name="clock">The clock of the server.</param>
public sealed class MapVolume(IMapProvider provider, IMapUsage usage, MapLimits limits, IClock clock)
{
    #region Properties

    private YearMonth Month => clock.GetCurrentInstant().InUtc().Date.ToYearMonth();

    #endregion Properties

    #region Public Methods

    /// <summary>Counts a request about to be sent. It stays counted when the provider then fails.</summary>
    /// <param name="use">What for.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once it is counted; or, and it must not be sent, <see cref="MapsErrors.NotConfigured"/> or
    /// <see cref="MapsErrors.VolumeUsedUp"/>.
    /// </returns>
    public async Task<Result<Unit>> TakeAsync(MapUse use, CancellationToken cancellationToken)
    {
        if (!provider.IsConfigured)
        {
            return Result.Failure<Unit>(MapsErrors.NotConfigured);
        }

        var isCounted = await usage.TryCountAsync(Month, use, limits.Of(use), cancellationToken);
        return isCounted ? Result.Success() : Result.Failure<Unit>(MapsErrors.VolumeUsedUp);
    }

    #endregion Public Methods
}
