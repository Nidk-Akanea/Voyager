using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Gives the avatar of a traveler to whoever sees the traveler: its owner, and the members of the groups of the trips it
/// is in. For anyone else the traveler is not found. The lists leave the avatars out, since each may weigh 2 MiB: the
/// screens ask for them one by one.
/// </summary>
/// <param name="travelers">Where the travelers are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class GetTravelerAvatar(ITravelerRepository travelers, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Gives the avatar.</summary>
    /// <param name="command">Which traveler.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// The avatar; or <see cref="TripsErrors.TravelerNotFound"/> when the caller does not see the traveler, or
    /// <see cref="TripsErrors.AvatarNotFound"/> when it has none.
    /// </returns>
    public async Task<Result<Avatar>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var traveler = await travelers.FindAsync(command.Id, cancellationToken);
        if (traveler is null || !await SeesAsync(command.Caller, traveler, cancellationToken))
        {
            return Result.Failure<Avatar>(TripsErrors.TravelerNotFound);
        }

        return traveler.Avatar is { } avatar ? Result.Success(avatar) : Result.Failure<Avatar>(TripsErrors.AvatarNotFound);
    }

    #endregion Public Methods

    #region Private Methods

    private async Task<bool> SeesAsync(UserId caller, Traveler traveler, CancellationToken cancellationToken)
    {
        if (traveler.OwnerId == caller)
        {
            return true;
        }

        // One question per group, not per trip.
        var asked = new HashSet<GroupId>();
        foreach (var trip in await trips.ListByTravelerAsync(traveler.Id, cancellationToken))
        {
            if (asked.Add(trip.GroupId) && await groups.IsMemberAsync(caller, trip.GroupId, cancellationToken))
            {
                return true;
            }
        }

        return false;
    }

    #endregion Private Methods

    #region Types

    /// <summary>Whose avatar to give.</summary>
    /// <param name="Caller">The user who asks.</param>
    /// <param name="Id">The traveler.</param>
    public sealed record Command(UserId Caller, TravelerId Id);

    #endregion Types
}
