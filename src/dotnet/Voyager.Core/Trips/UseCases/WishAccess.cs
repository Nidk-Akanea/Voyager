using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Who sees a wish: the members of the group of its trip, and no one else. A wish of another group is not found, as if
/// it did not exist, so that its identifier tells nothing.
/// </summary>
internal static class WishAccess
{
    #region Public Methods

    /// <summary>
    /// Finds a wish the caller may see and change.
    /// </summary>
    /// <param name="wishes">Where the wishes are kept.</param>
    /// <param name="trips">Where the trips are kept.</param>
    /// <param name="groups">Who is in which group.</param>
    /// <param name="caller">The user who asks.</param>
    /// <param name="id">The wish.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>The wish, or <see cref="TripsErrors.WishNotFound"/> when there is none or it is not the caller's to see.</returns>
    public static async Task<Result<Wish>> FindVisibleAsync(
        IWishRepository wishes,
        ITripRepository trips,
        IGroupMembership groups,
        UserId caller,
        WishId id,
        CancellationToken cancellationToken)
    {
        var wish = await wishes.FindAsync(id, cancellationToken);
        if (wish is null)
        {
            return Result.Failure<Wish>(TripsErrors.WishNotFound);
        }

        // A trip the caller may not see hides its wishes too: the same error as a wish that does not exist.
        var trip = await TripAccess.FindVisibleAsync(trips, groups, caller, wish.TripId, cancellationToken);
        return trip.IsSuccess ? Result.Success(wish) : Result.Failure<Wish>(TripsErrors.WishNotFound);
    }

    #endregion Public Methods
}
