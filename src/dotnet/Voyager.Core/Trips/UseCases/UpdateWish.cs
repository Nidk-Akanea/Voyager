using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Refines a wish: its text and its type. Any member of the group of its trip may. When another member changed the same one
/// since the caller read it, nothing is written: the caller sees what it is now, then decides. What the new type no longer
/// allows is undone: a place that becomes something else lets go of its wishes, and an attached wish that becomes a place or
/// is no longer classed is detached.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class UpdateWish(IWishRepository wishes, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Changes the wish.</summary>
    /// <param name="command">Which wish and what the member typed.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// The wish as it is now; or why it is refused: wish not found, a text or a type that is refused, or one that another
    /// member changed meanwhile (<see cref="WishDetails.Change"/>).
    /// </returns>
    public async Task<Result<Wish>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Id, cancellationToken);
        if (access.IsFailure)
        {
            return access;
        }

        var details = Wish.Validate(command.Details);
        if (details.IsFailure)
        {
            return Result.Failure<Wish>(details.Error);
        }

        var updated = await wishes.UpdateAsync(command.Id, details.Value, command.Read, cancellationToken);
        if (updated.IsFailure)
        {
            return Result.Failure<Wish>(updated.Error);
        }

        // Read again: another member may have changed or deleted it meanwhile.
        return await wishes.FindAsync(command.Id, cancellationToken) is { } wish
            ? Result.Success(wish)
            : Result.Failure<Wish>(TripsErrors.WishNotFound);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which wish to change.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Id">The wish.</param>
    /// <param name="Details">The text and the type, as typed.</param>
    /// <param name="Read">Those the member read before; null to replace whatever is there.</param>
    public sealed record Command(UserId Caller, WishId Id, WishDetails Details, WishDetails? Read = null);

    #endregion Types
}
