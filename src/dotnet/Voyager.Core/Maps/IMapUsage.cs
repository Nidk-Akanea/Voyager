using NodaTime;

namespace Voyager.Core.Maps;

/// <summary>
/// How many requests the server sent the provider of the maps, month by month. Kept with the data of the server, so that
/// a restart does not forget them.
/// </summary>
public interface IMapUsage
{
    /// <summary>
    /// Counts one more request, unless the limit is reached: the check and the writing are one change, so that requests sent
    /// at the same time never go past it.
    /// </summary>
    /// <param name="month">The month, in UTC.</param>
    /// <param name="use">The use.</param>
    /// <param name="limit">The most requests of the month.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>True when it is counted; false when the limit is reached.</returns>
    Task<bool> TryCountAsync(YearMonth month, MapUse use, int limit, CancellationToken cancellationToken);
}
