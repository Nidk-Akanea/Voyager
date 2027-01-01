using Voyager.Core.Shared;
using Voyager.Core.Trips;
using Voyager.Persistence.Trips;

namespace Voyager.Persistence.Tests.Support;

/// <summary>A repository of the board that takes a new context for each call, like each request of the server.</summary>
internal sealed class PerCallWishBoardRepository(TestDatabase database) : IWishBoardRepository
{
    public Task<Result<Unit>> ChangeStatusAsync(
        WishId wish,
        Func<Wish, int, Result<WishStatus>> decide,
        CancellationToken cancellationToken) =>
        CallAsync(board => board.ChangeStatusAsync(wish, decide, cancellationToken));

    public Task<IReadOnlyDictionary<TripId, int>> CountAwaitingOpinionAsync(
        IReadOnlyCollection<TripId> trips,
        UserId member,
        CancellationToken cancellationToken) =>
        CallAsync(board => board.CountAwaitingOpinionAsync(trips, member, cancellationToken));

    public Task<bool> GiveOpinionAsync(WishId wish, WishOpinion opinion, CancellationToken cancellationToken) =>
        CallAsync(board => board.GiveOpinionAsync(wish, opinion, cancellationToken));

    public Task<bool> WithdrawOpinionAsync(WishId wish, UserId member, CancellationToken cancellationToken) =>
        CallAsync(board => board.WithdrawOpinionAsync(wish, member, cancellationToken));

    private async Task<T> CallAsync<T>(Func<WishBoardRepository, Task<T>> call)
    {
        await using var context = database.CreateContext();
        return await call(new WishBoardRepository(context));
    }
}
