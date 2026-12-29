using Voyager.Core.Shared;
using Voyager.Core.Trips;
using Voyager.Persistence.Trips;

namespace Voyager.Persistence.Tests.Support;

/// <summary>A repository of the images that takes a new context for each call, like each request of the server.</summary>
internal sealed class PerCallWishImageRepository(TestDatabase database) : IWishImageRepository
{
    public async Task<Result<Unit>> AddAsync(
        WishId wish,
        WishImage image,
        WishImageFiles files,
        CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new WishImageRepository(context).AddAsync(wish, image, files, cancellationToken);
    }

    public async Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishImages, Result<WishImages>> change,
        CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new WishImageRepository(context).ChangeAsync(wish, change, cancellationToken);
    }

    public async Task<ReadOnlyMemory<byte>?> ReadAsync(
        WishId wish,
        WishImageId image,
        WishImageSize size,
        CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new WishImageRepository(context).ReadAsync(wish, image, size, cancellationToken);
    }
}
