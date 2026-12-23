using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Deletes a wish for good. Any member of the group of its trip may. The wishes attached to a deleted destination are not
/// deleted: they go back to the end of the main list.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class DeleteWish(IWishRepository wishes, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Deletes the wish.</summary>
    /// <param name="command">Which wish.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>Nothing; or <see cref="TripsErrors.WishNotFound"/>.</returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Id, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        await wishes.DeleteAsync(command.Id, cancellationToken);
        return Result.Success();
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which wish to delete.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Id">The wish.</param>
    public sealed record Command(UserId Caller, WishId Id);

    #endregion Types
}
