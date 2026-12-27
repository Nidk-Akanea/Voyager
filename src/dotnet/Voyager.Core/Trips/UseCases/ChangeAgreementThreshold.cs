using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Changes the threshold of agreement of a trip: the part of the members who must agree with a wish before it is ready to
/// be selected. Any member of its group may. If two members change it at the same time, the last one wins.
/// </summary>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class ChangeAgreementThreshold(ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Changes the threshold.</summary>
    /// <param name="command">Which trip and its new threshold.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// The changed trip; or why it is refused: <see cref="TripsErrors.TripNotFound"/>, or a threshold out of range
    /// (<see cref="Trip.ChangeAgreementThreshold"/>).
    /// </returns>
    public async Task<Result<Trip>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await TripAccess.FindVisibleAsync(trips, groups, command.Caller, command.Id, cancellationToken);
        if (access.IsFailure)
        {
            return access;
        }

        var changed = access.Value.ChangeAgreementThreshold(command.Threshold);
        if (changed.IsFailure)
        {
            return changed;
        }

        await trips.ChangeAgreementThresholdAsync(command.Id, changed.Value.AgreementThreshold, cancellationToken);
        return await TripAccess.ReloadAsync(trips, command.Id, cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which trip to change, and its new threshold.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Id">The trip.</param>
    /// <param name="Threshold">The new threshold, in percent.</param>
    public sealed record Command(UserId Caller, TripId Id, int Threshold);

    #endregion Types
}
