using Voyager.Core.Tests.Contracts;
using Voyager.Core.Trips;
using Voyager.Persistence.Tests.Support;

namespace Voyager.Persistence.Tests.Trips;

/// <summary>PostgreSQL keeps the promises of the port: the tests are those of the contract.</summary>
[TestClass]
public sealed class WishRepositoryTests : WishRepositoryContract
{
    private static TestDatabase _database = null!;

    protected override IWishRepository Wishes => _database.Wishes;

    [ClassCleanup]
    public static async Task CleanupAsync() => await _database.DisposeAsync();

    [ClassInitialize]
    public static async Task InitializeAsync(TestContext context)
    {
        ArgumentNullException.ThrowIfNull(context);

        _database = await TestDatabase.CreateAsync();
    }

    protected override Task DeleteTripAsync(TripId trip) => _database.Trips.DeleteAsync(trip, CancellationToken.None);

    protected override async Task<TripId> NewTripAsync() => (await _database.SeedAsync(new TripBuilder().Build())).Id;
}
