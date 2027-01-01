using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Support;

/// <summary>The changes of a wish by a member who does not say what they read: the last one wins.</summary>
public static class WishRepositoryExtensions
{
    public static Task<Result<Unit>> ChangePositionAsync(
        this IWishRepository wishes,
        WishId wish,
        GeoPoint? position,
        CancellationToken cancellationToken) =>
        wishes.ChangePositionAsync(wish, position, read: null, cancellationToken);

    public static Task<Result<Unit>> ChangeTimingAsync(
        this IWishRepository wishes,
        WishId wish,
        WishTiming timing,
        CancellationToken cancellationToken) =>
        wishes.ChangeTimingAsync(wish, timing, read: null, cancellationToken);

    public static Task<Result<Unit>> UpdateAsync(
        this IWishRepository wishes,
        WishId wish,
        WishDetails details,
        CancellationToken cancellationToken) =>
        wishes.UpdateAsync(wish, details, read: null, cancellationToken);
}
