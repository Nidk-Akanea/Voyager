using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Lists the trips of a group, to a member of that group, with what the home shows of each: its travelers, and how many of
/// its wishes await the opinion of that member.
/// </summary>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="travelers">Where the travelers are kept.</param>
/// <param name="board">Where the opinions on the wishes are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class ListTrips(
    ITripRepository trips,
    ITravelerRepository travelers,
    IWishBoardRepository board,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Lists the trips.</summary>
    /// <param name="command">Which group.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>The trips, in the order they were created, with what the home shows of each; or why it is refused: not a member.</returns>
    public async Task<Result<GroupTripsView>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        if (!await groups.IsMemberAsync(command.Caller, command.Group, cancellationToken))
        {
            return Result.Failure<GroupTripsView>(TripsErrors.NotAMember);
        }

        var ofGroup = await trips.ListByGroupAsync(command.Group, cancellationToken);
        var travelerIds = ofGroup.SelectMany(trip => trip.Travelers).ToHashSet();
        var tripIds = ofGroup.Select(trip => trip.Id).ToList();
        return Result.Success(new GroupTripsView(
            ofGroup,
            await travelers.ListByIdsAsync(travelerIds, cancellationToken),
            await board.CountAwaitingOpinionAsync(tripIds, command.Caller, cancellationToken)));
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which group to look into.</summary>
    /// <param name="Caller">The user who asks.</param>
    /// <param name="Group">The group.</param>
    public sealed record Command(UserId Caller, GroupId Group);

    #endregion Types
}
