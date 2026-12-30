using Voyager.Core.Shared;
using Voyager.Core.Trips;
using Voyager.Persistence.Trips;

namespace Voyager.Persistence.Tests.Support;

/// <summary>
/// A repository of the attached files that takes a new context for each call, like each request of the server.
/// </summary>
internal sealed class PerCallWishAttachmentRepository(TestDatabase database) : IWishAttachmentRepository
{
    public async Task<Result<Unit>> AddAsync(
        WishId wish,
        WishAttachment attachment,
        WishAttachmentFile file,
        CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new WishAttachmentRepository(context).AddAsync(wish, attachment, file, cancellationToken);
    }

    public async Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishAttachments, Result<WishAttachments>> change,
        CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new WishAttachmentRepository(context).ChangeAsync(wish, change, cancellationToken);
    }

    public async Task<ReadOnlyMemory<byte>?> ReadAsync(
        WishId wish,
        WishAttachmentId attachment,
        CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new WishAttachmentRepository(context).ReadAsync(wish, attachment, cancellationToken);
    }
}
