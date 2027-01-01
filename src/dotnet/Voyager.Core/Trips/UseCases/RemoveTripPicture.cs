using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Removes a picture from a trip, for good: any member of its group may, whoever added it. If it was behind the trip, the trip
/// goes back to the image of a new trip.
/// </summary>
/// <param name="pictures">Where the pictures are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class RemoveTripPicture(ITripPictureRepository pictures, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Removes the picture.</summary>
    /// <param name="command">Which picture.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// The trip, with its ambience as it is now; or why it is refused: trip not found, or
    /// <see cref="TripsErrors.PictureNotFound"/> when it is already gone.
    /// </returns>
    public async Task<Result<Trip>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await TripAccess.FindVisibleAsync(trips, groups, command.Caller, command.Trip, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Trip>(access.Error);
        }

        var removed = await pictures.RemoveAsync(command.Trip, command.Picture, cancellationToken);
        return removed.IsFailure
            ? Result.Failure<Trip>(removed.Error)
            : await TripAccess.ReloadAsync(trips, command.Trip, cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which picture to remove.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Trip">The trip.</param>
    /// <param name="Picture">The picture.</param>
    public sealed record Command(UserId Caller, TripId Trip, TripPictureId Picture);

    #endregion Types
}
