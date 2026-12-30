using Voyager.Core.Tests.Contracts;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Support;

/// <summary>The fake keeps the promises of the port of the attached files, like the real storage.</summary>
[TestClass]
public sealed class InMemoryWishAttachmentRepositoryTests : WishAttachmentRepositoryContract
{
    private readonly TripsWorld _world = new();

    protected override IWishAttachmentRepository Attachments => _world.Wishes;

    protected override IWishBoardRepository Board => _world.Wishes;

    protected override IWishImageRepository Images => _world.Wishes;

    protected override IWishRepository Wishes => _world.Wishes;

    protected override Task<TripId> NewTripAsync() => Task.FromResult(_world.AddTripOfMyGroup().Id);
}
