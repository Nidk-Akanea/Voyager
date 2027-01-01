using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Changes the ambience of a trip, for the whole group: the image behind it and how visible it is. Any member of its group
/// may. If two members change it at the same time, the last one wins.
/// </summary>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class ChangeTripAmbience(ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Changes the ambience.</summary>
    /// <param name="command">Which trip and its new ambience.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// The changed trip; or why it is refused: <see cref="TripsErrors.TripNotFound"/>,
    /// <see cref="TripsErrors.PictureNotFound"/>, or what <c>TripAmbience.Create</c> refuses.
    /// </returns>
    public async Task<Result<Trip>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await TripAccess.FindVisibleAsync(trips, groups, command.Caller, command.Id, cancellationToken);
        if (access.IsFailure)
        {
            return access;
        }

        var ambience = command.Picture is { } picture
            ? TripAmbience.Create(picture, command.Presence)
            : TripAmbience.Create(command.Backdrop, command.Presence);
        if (ambience.IsFailure)
        {
            return Result.Failure<Trip>(ambience.Error);
        }

        var changed = await trips.ChangeAmbienceAsync(command.Id, ambience.Value, cancellationToken);
        return changed.IsFailure
            ? Result.Failure<Trip>(changed.Error)
            : await TripAccess.ReloadAsync(trips, command.Id, cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which trip to change, and its new ambience.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Id">The trip.</param>
    /// <param name="Picture">The picture of the group behind the trip; null for an image of the collection.</param>
    /// <param name="Backdrop">The image of the collection behind the trip; ignored with a picture.</param>
    /// <param name="Presence">How visible the image is, in percent.</param>
    public sealed record Command(UserId Caller, TripId Id, TripPictureId? Picture, Backdrop Backdrop, int Presence);

    #endregion Types
}
