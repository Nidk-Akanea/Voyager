using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Shows the wishes of a trip as a board, to a member of its group: a column for each status, in each the wishes the
/// members want the most first, each with how far the group agrees on it; and how much room its files take.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="pictures">Where their pictures are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class GetWishBoard(
    IWishRepository wishes,
    ITripRepository trips,
    ITripPictureRepository pictures,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Reads the board.</summary>
    /// <param name="command">Which trip.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>The board; or <see cref="TripsErrors.TripNotFound"/>.</returns>
    public async Task<Result<WishBoardView>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await TripAccess.FindVisibleAsync(trips, groups, command.Caller, command.Trip, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<WishBoardView>(access.Error);
        }

        var trip = access.Value;
        var members = await groups.ListMembersAsync(trip.GroupId, cancellationToken);
        var ofTrip = await wishes.ListByTripAsync(trip.Id, cancellationToken);
        return Result.Success(new WishBoardView(
            WishBoard.Arrange(ofTrip, members, trip.AgreementThreshold),
            TripFileVolume.Of(ofTrip, await pictures.ListAsync(trip.Id, cancellationToken))));
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which trip to look into.</summary>
    /// <param name="Caller">The user who asks.</param>
    /// <param name="Trip">The trip.</param>
    public sealed record Command(UserId Caller, TripId Trip);

    #endregion Types
}
