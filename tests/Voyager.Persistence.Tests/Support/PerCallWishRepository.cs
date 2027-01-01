using Voyager.Core.Shared;
using Voyager.Core.Trips;
using Voyager.Persistence.Trips;

namespace Voyager.Persistence.Tests.Support;

/// <summary>A wish repository that takes a new context for each call, like each request of the server.</summary>
internal sealed class PerCallWishRepository(TestDatabase database) : IWishRepository
{
    public Task<bool> AttachAsync(WishId wish, WishId destination, CancellationToken cancellationToken) =>
        CallAsync(wishes => wishes.AttachAsync(wish, destination, cancellationToken));

    public Task<Result<Unit>> ChangePositionAsync(
        WishId wish,
        GeoPoint? position,
        ReadValue<GeoPoint?>? read,
        CancellationToken cancellationToken) =>
        CallAsync(wishes => wishes.ChangePositionAsync(wish, position, read, cancellationToken));

    public Task<Result<Unit>> ChangeNoteAsync(
        WishId wish,
        FormattedText? text,
        int readVersion,
        CancellationToken cancellationToken) =>
        CallAsync(wishes => wishes.ChangeNoteAsync(wish, text, readVersion, cancellationToken));

    public Task<Result<Unit>> ChangeTimingAsync(
        WishId wish,
        WishTiming timing,
        WishTiming? read,
        CancellationToken cancellationToken) =>
        CallAsync(wishes => wishes.ChangeTimingAsync(wish, timing, read, cancellationToken));

    public async Task DeleteAsync(WishId id, CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        await new WishRepository(context).DeleteAsync(id, cancellationToken);
    }

    public Task<bool> DetachAsync(WishId wish, CancellationToken cancellationToken) =>
        CallAsync(wishes => wishes.DetachAsync(wish, cancellationToken));

    public Task<Wish?> FindAsync(WishId id, CancellationToken cancellationToken) =>
        CallAsync(wishes => wishes.FindAsync(id, cancellationToken));

    public Task<IReadOnlyList<Wish>> ListByTripAsync(TripId trip, CancellationToken cancellationToken) =>
        CallAsync(wishes => wishes.ListByTripAsync(trip, cancellationToken));

    public Task<bool> MoveAsync(WishId wish, int position, CancellationToken cancellationToken) =>
        CallAsync(wishes => wishes.MoveAsync(wish, position, cancellationToken));

    public Task<bool> TryAddAsync(Wish wish, CancellationToken cancellationToken) =>
        CallAsync(wishes => wishes.TryAddAsync(wish, cancellationToken));

    public Task<Result<Unit>> UpdateAsync(
        WishId id,
        WishDetails details,
        WishDetails? read,
        CancellationToken cancellationToken) =>
        CallAsync(wishes => wishes.UpdateAsync(id, details, read, cancellationToken));

    private async Task<T> CallAsync<T>(Func<WishRepository, Task<T>> call)
    {
        await using var context = database.CreateContext();
        return await call(new WishRepository(context));
    }
}
