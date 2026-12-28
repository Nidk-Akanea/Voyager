using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Maps;
using Voyager.Core.Tests.Contracts;
using Voyager.Persistence.Maps;
using Voyager.Persistence.Tests.Support;

namespace Voyager.Persistence.Tests.Maps;

/// <summary>
/// PostgreSQL keeps the promises of the port, also for requests sent at the same time, which the fake of the core cannot
/// show.
/// </summary>
[TestClass]
public sealed class MapUsageTests : MapUsageContract
{
    private static TestDatabase _database = null!;

    protected override IMapUsage Usage { get; } = new PerCallMapUsage();

    [ClassCleanup]
    public static async Task CleanupAsync() => await _database.DisposeAsync();

    [ClassInitialize]
    public static async Task InitializeAsync(TestContext context)
    {
        ArgumentNullException.ThrowIfNull(context);

        _database = await TestDatabase.CreateAsync();
    }

    [TestMethod]
    public async Task TryCount_ManyRequestsAtTheSameTime_NeverGoPastTheLimit()
    {
        const int limit = 10;
        var results = await TestDatabaseSeeding.RunTogetherAsync(
            [.. Enumerable.Range(0, 2 * limit).Select(_ =>
                (Func<Task<bool>>)(() => Usage.TryCountAsync(Month, MapUse.Tile, limit, CancellationToken.None)))]);

        results.Count(counted => counted).Should().Be(limit);
        (await Usage.TryCountAsync(Month, MapUse.Tile, limit, CancellationToken.None)).Should().BeFalse();
        (await Usage.TryCountAsync(Month, MapUse.Tile, limit + 1, CancellationToken.None)).Should().BeTrue();
    }

    // A new context for each call, like each request of the server.
    private sealed class PerCallMapUsage : IMapUsage
    {
        public async Task<bool> TryCountAsync(YearMonth month, MapUse use, int limit, CancellationToken cancellationToken)
        {
            await using var context = _database.CreateContext();
            return await new MapUsage(context).TryCountAsync(month, use, limit, cancellationToken);
        }
    }
}
