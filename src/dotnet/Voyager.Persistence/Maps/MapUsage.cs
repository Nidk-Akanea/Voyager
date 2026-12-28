using Microsoft.EntityFrameworkCore;

using NodaTime;

using Voyager.Core.Maps;

namespace Voyager.Persistence.Maps;

/// <summary>Counts the requests of the maps in the database.</summary>
/// <param name="database">The database of the request.</param>
public sealed class MapUsage(VoyagerDbContext database) : IMapUsage
{
    #region Public Methods

    /// <inheritdoc />
    public async Task<bool> TryCountAsync(YearMonth month, MapUse use, int limit, CancellationToken cancellationToken)
    {
        // The first request of a month makes its line, which the limit below does not check.
        if (limit <= 0)
        {
            return false;
        }

        // One statement: PostgreSQL locks the line, so that requests of the same moment are counted one after the other.
        var counted = await database.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO map_usage (month, use, count) VALUES ({MapUsageConfiguration.ToText(month)}, {(int)use}, 1)
            ON CONFLICT (month, use) DO UPDATE SET count = map_usage.count + 1 WHERE map_usage.count < {limit}
            """,
            cancellationToken);
        return counted > 0;
    }

    #endregion Public Methods
}
