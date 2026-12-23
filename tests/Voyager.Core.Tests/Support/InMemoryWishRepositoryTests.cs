using Voyager.Core.Tests.Contracts;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Support;

/// <summary>The fake keeps the promises of the port, like the real storage.</summary>
[TestClass]
public sealed class InMemoryWishRepositoryTests : WishRepositoryContract
{
    private readonly TripsWorld _world = new();

    protected override IWishRepository Wishes => _world.Wishes;

    protected override Task DeleteTripAsync(TripId trip) => _world.Trips.DeleteAsync(trip, CancellationToken.None);

    protected override Task<TripId> NewTripAsync() => Task.FromResult(_world.AddTripOfMyGroup().Id);
}
