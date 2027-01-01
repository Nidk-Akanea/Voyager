using Voyager.Core.Tests.Contracts;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Support;

/// <summary>The fake keeps the promises of the port of the pictures, like the real storage.</summary>
[TestClass]
public sealed class InMemoryTripPictureRepositoryTests : TripPictureRepositoryContract
{
    private readonly TripsWorld _world = new();

    protected override IWishImageRepository Images => _world.Wishes;

    protected override ITripPictureRepository Pictures => _world.Pictures;

    protected override ITripRepository Trips => _world.Trips;

    protected override IWishRepository Wishes => _world.Wishes;

    protected override Task<TripId> NewTripAsync() => Task.FromResult(_world.AddTripOfMyGroup().Id);
}
