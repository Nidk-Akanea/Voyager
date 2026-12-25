using Voyager.Core.Tests.Contracts;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Support;

/// <summary>The fake keeps the promises of the port of the board, as the real storage will.</summary>
[TestClass]
public sealed class InMemoryWishBoardRepositoryTests : WishBoardRepositoryContract
{
    private readonly TripsWorld _world = new();

    protected override IWishBoardRepository Board => _world.Wishes;

    protected override IWishRepository Wishes => _world.Wishes;

    protected override Task<TripId> NewTripAsync() => Task.FromResult(_world.AddTripOfMyGroup().Id);
}
