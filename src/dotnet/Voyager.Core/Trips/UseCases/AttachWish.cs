using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Attaches a theme or an activity to a destination of the same trip, at the end of the destination's list ("Tram 28"
/// under "Lisbon"). One destination at a time, on one level. Any member of the group of the trip may.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class AttachWish(IWishRepository wishes, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Attaches the wish.</summary>
    /// <param name="command">Which wish, and to which destination.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish or destination not found, not a destination, or a wish that cannot be
    /// attached.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var check = await CheckAsync(command, cancellationToken);
        if (check.IsFailure || await wishes.AttachAsync(command.Id, command.Destination, cancellationToken))
        {
            return check;
        }

        // The storage found a change in between (a deletion, another type): say which, as it is now.
        var again = await CheckAsync(command, cancellationToken);
        return again.IsFailure ? again : Result.Failure<Unit>(TripsErrors.DestinationNotFound);
    }

    #endregion Public Methods

    #region Private Methods

    private async Task<Result<Unit>> CheckAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Id, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        var wish = access.Value;
        var destination = await wishes.FindAsync(command.Destination, cancellationToken);
        if (destination is null || destination.TripId != wish.TripId)
        {
            return Result.Failure<Unit>(TripsErrors.DestinationNotFound);
        }

        if (!destination.CanHoldWishes)
        {
            return Result.Failure<Unit>(TripsErrors.NotADestination);
        }

        return wish.CanBeAttached ? Result.Success() : Result.Failure<Unit>(TripsErrors.CannotBeAttached);
    }

    #endregion Private Methods

    #region Types

    /// <summary>Which wish to attach.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Id">The wish: a theme or an activity.</param>
    /// <param name="Destination">The destination, in the same trip.</param>
    public sealed record Command(UserId Caller, WishId Id, WishId Destination);

    #endregion Types
}
