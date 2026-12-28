using NodaTime;

using Voyager.Core.Maps;

namespace Voyager.Core.Tests.Support;

/// <summary>Counts the requests of the maps in memory.</summary>
internal sealed class InMemoryMapUsage : IMapUsage
{
    private readonly Dictionary<(YearMonth Month, MapUse Use), int> _counts = [];

    public int CountOf(YearMonth month, MapUse use) => _counts.GetValueOrDefault((month, use));

    public Task<bool> TryCountAsync(YearMonth month, MapUse use, int limit, CancellationToken cancellationToken)
    {
        var count = CountOf(month, use);
        if (count >= limit)
        {
            return Task.FromResult(false);
        }

        _counts[(month, use)] = count + 1;
        return Task.FromResult(true);
    }
}
