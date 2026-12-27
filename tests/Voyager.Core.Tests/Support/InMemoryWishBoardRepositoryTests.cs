using Voyager.Core.Tests.Contracts;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Support;

/// <summary>The fake keeps the promises of the port of the board, like the real storage.</summary>
[TestClass]
public sealed class InMemoryWishBoardRepositoryTests : WishBoardRepositoryContract
{
    private readonly TripsWorld _world = new();

    protected override IWishBoardRepository Board => _world.Wishes;

    protected override ITripRepository Trips => _world.Trips;

    protected override IWishRepository Wishes => _world.Wishes;

    protected override Task<TripId> NewTripAsync() => Task.FromResult(_world.AddTripOfMyGroup().Id);
}
