using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Lists the wishes of a trip, to a member of its group, in the order they are shown.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class ListWishes(IWishRepository wishes, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Lists the wishes.</summary>
    /// <param name="command">Which trip.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// The main list in its order, each destination followed by the wishes attached to it; or
    /// <see cref="TripsErrors.TripNotFound"/>.
    /// </returns>
    public async Task<Result<IReadOnlyList<Wish>>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await TripAccess.FindVisibleAsync(trips, groups, command.Caller, command.Trip, cancellationToken);
        return access.IsFailure
            ? Result.Failure<IReadOnlyList<Wish>>(access.Error)
            : Result.Success(WishList.Arrange(await wishes.ListByTripAsync(command.Trip, cancellationToken)));
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which trip to look into.</summary>
    /// <param name="Caller">The user who asks.</param>
    /// <param name="Trip">The trip.</param>
    public sealed record Command(UserId Caller, TripId Trip);

    #endregion Types
}
