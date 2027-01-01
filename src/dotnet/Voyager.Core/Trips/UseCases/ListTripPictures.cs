using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Lists the pictures of a trip, for a member of its group, without their files; and says how much room the files of the trip
/// take.
/// </summary>
/// <param name="pictures">Where the pictures are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class ListTripPictures(ITripPictureRepository pictures, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Lists the pictures.</summary>
    /// <param name="command">Which trip.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>The pictures, from the oldest; or <see cref="TripsErrors.TripNotFound"/>.</returns>
    public async Task<Result<TripPicturesView>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await TripAccess.FindVisibleAsync(trips, groups, command.Caller, command.Trip, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<TripPicturesView>(access.Error);
        }

        return Result.Success(new TripPicturesView(
            await pictures.ListAsync(command.Trip, cancellationToken),
            await pictures.WeighFilesAsync(command.Trip, cancellationToken)));
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which trip to look into.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Trip">The trip.</param>
    public sealed record Command(UserId Caller, TripId Trip);

    #endregion Types
}
