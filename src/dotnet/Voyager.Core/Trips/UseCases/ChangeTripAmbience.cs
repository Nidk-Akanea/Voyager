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
    /// The changed trip; or why it is refused: <see cref="TripsErrors.TripNotFound"/>, or what
    /// <see cref="TripAmbience.Create"/> refuses.
    /// </returns>
    public async Task<Result<Trip>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await TripAccess.FindVisibleAsync(trips, groups, command.Caller, command.Id, cancellationToken);
        if (access.IsFailure)
        {
            return access;
        }

        var ambience = TripAmbience.Create(command.Backdrop, command.Presence);
        if (ambience.IsFailure)
        {
            return Result.Failure<Trip>(ambience.Error);
        }

        var changed = access.Value.WithAmbience(ambience.Value);
        await trips.ChangeAmbienceAsync(command.Id, changed.Ambience, cancellationToken);
        return await TripAccess.ReloadAsync(trips, command.Id, cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which trip to change, and its new ambience.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Id">The trip.</param>
    /// <param name="Backdrop">The image behind the trip.</param>
    /// <param name="Presence">How visible the image is, in percent.</param>
    public sealed record Command(UserId Caller, TripId Id, Backdrop Backdrop, int Presence);

    #endregion Types
}
