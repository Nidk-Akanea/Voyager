using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Gives a wish its position, in place of the one it had: any member of the group of its trip may, for a wish of a type
/// that has one (<see cref="Wish.CanHavePosition"/>). When another member changed it since the caller read it, nothing is
/// written. It is the wish's own: those attached to a place do not take it.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class GiveWishPosition(IWishRepository wishes, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Gives the position.</summary>
    /// <param name="command">Which wish, and where it is.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, coordinates that cannot be read or do not exist
    /// (<see cref="WishPosition.Read"/>), <see cref="TripsErrors.CannotHavePosition"/> or
    /// <see cref="TripsErrors.PositionChanged"/>.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        var position = WishPosition.Read(command.Coordinates);
        return position.IsFailure
            ? Result.Failure<Unit>(position.Error)
            : await wishes.ChangePositionAsync(command.Wish, position.Value, command.Read, cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which wish, and where it is.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Coordinates">What the member typed, such as <c>47.5622, -2.8371</c>.</param>
    /// <param name="Read">The position the member read before; null to replace whatever is there.</param>
    /// <remarks>
    /// Personal data: the text of a record would write what the member typed, in a log or in the message of a failed test.
    /// </remarks>
    public sealed record Command(UserId Caller, WishId Wish, string? Coordinates, ReadValue<GeoPoint?>? Read = null)
    {
        /// <summary>The name of the type, and nothing of what it holds.</summary>
        /// <returns>The name of the type.</returns>
        public override string ToString() => $"{nameof(GiveWishPosition)}.{nameof(Command)}";
    }

    #endregion Types
}
