using Voyager.Core.Shared;
using Voyager.Core.Trips;
using Voyager.Persistence.Trips;

namespace Voyager.Persistence.Tests.Support;

/// <summary>A repository of the links that takes a new context for each call, like each request of the server.</summary>
internal sealed class PerCallWishLinkRepository(TestDatabase database) : IWishLinkRepository
{
    public async Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishLinks, Result<WishLinks>> change,
        CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new WishLinkRepository(context).ChangeAsync(wish, change, cancellationToken);
    }
}
