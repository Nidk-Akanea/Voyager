using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Maps;

namespace Voyager.Core.Tests.Contracts;

/// <summary>
/// What <see cref="IMapUsage"/> promises, run on the fake of the core and on PostgreSQL (the file is linked in
/// Voyager.Persistence.Tests).
/// </summary>
[TestClass]
public abstract class MapUsageContract
{
    // Each test has its own month: they share one database.
    private static int _months;

    private readonly YearMonth _month = new LocalDate(2026, 1, 1).PlusMonths(2 * Interlocked.Increment(ref _months)).ToYearMonth();

    protected abstract IMapUsage Usage { get; }

    protected YearMonth Month => _month;

    [TestMethod]
    public async Task TryCount_UpToTheLimit_ThenRefusesWithoutCounting()
    {
        for (var sent = 1; sent <= 3; sent++)
        {
            (await TryCountAsync(MapUse.Tile, limit: 3)).Should().BeTrue();
        }

        (await TryCountAsync(MapUse.Tile, limit: 3)).Should().BeFalse();
        (await TryCountAsync(MapUse.Tile, limit: 3)).Should().BeFalse();
        (await TryCountAsync(MapUse.Tile, limit: 4)).Should().BeTrue("the host raised the limit, and the refusals did not count");
        (await TryCountAsync(MapUse.Tile, limit: 4)).Should().BeFalse();
    }

    [TestMethod]
    public async Task TryCount_LimitOfZero_RefusesEvenTheFirst()
    {
        (await TryCountAsync(MapUse.Search, limit: 0)).Should().BeFalse();

        (await TryCountAsync(MapUse.Search, limit: 1)).Should().BeTrue();
    }

    [TestMethod]
    public async Task TryCount_AnotherUseOrAnotherMonth_IsCountedApart()
    {
        await TryCountAsync(MapUse.Tile, limit: 1);

        (await TryCountAsync(MapUse.Search, limit: 1)).Should().BeTrue();
        (await Usage.TryCountAsync(Month.PlusMonths(1), MapUse.Tile, 1, CancellationToken.None)).Should().BeTrue();
        (await TryCountAsync(MapUse.Tile, limit: 1)).Should().BeFalse();
    }

    private Task<bool> TryCountAsync(MapUse use, int limit) =>
        Usage.TryCountAsync(Month, use, limit, CancellationToken.None);
}
