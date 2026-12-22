using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Refines a wish: its text, its note and its type. Any member of the group of its trip may; if two members change it at
/// the same time, the last one wins. What the new type no longer allows is undone: a destination that becomes something
/// else lets go of its wishes, and an attached wish that is no longer a theme or an activity is detached.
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
    /// <returns>The wish as it is now; or why it is refused.</returns>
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

        await wishes.UpdateAsync(command.Id, details.Value, cancellationToken);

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
    /// <param name="Details">The text, the note and the type, as typed.</param>
    public sealed record Command(UserId Caller, WishId Id, WishDetails Details);

    #endregion Types
}
