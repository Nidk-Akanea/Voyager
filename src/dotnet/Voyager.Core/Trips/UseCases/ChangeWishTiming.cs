using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Changes when and for how long a wish of the type time is (<see cref="Wish.CanHaveTiming"/>): any member of the group of
/// its trip may. When another member changed the same one since the caller read it, nothing is written: the caller sees what
/// it is now, then decides.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class ChangeWishTiming(IWishRepository wishes, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Changes the period and the duration.</summary>
    /// <param name="command">Which wish, and what the member chose.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, a period or a duration that is refused
    /// (<see cref="WishTiming.Validate"/>), <see cref="TripsErrors.CannotHaveTiming"/>, or one that another member changed
    /// meanwhile (<see cref="WishTiming.Change"/>).
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        var timing = WishTiming.Validate(command.Timing);
        return timing.IsFailure
            ? Result.Failure<Unit>(timing.Error)
            : await wishes.ChangeTimingAsync(command.Wish, timing.Value, command.Read, cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which wish, and what the member chose.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Timing">The period and the duration, not checked yet; <see cref="WishTiming.None"/> to remove both.</param>
    /// <param name="Read">Those the member read before; null to replace whatever is there.</param>
    public sealed record Command(UserId Caller, WishId Wish, WishTiming Timing, WishTiming? Read = null);

    #endregion Types
}
