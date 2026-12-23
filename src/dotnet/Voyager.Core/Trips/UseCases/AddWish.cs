using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Notes a wish in a trip, at the end of its main list: any member of the group of the trip may, and becomes its author.
/// A creation sent again, with the same identifier and the same content, works as the first time.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
/// <param name="clock">The clock of the server.</param>
public sealed class AddWish(IWishRepository wishes, ITripRepository trips, IGroupMembership groups, IClock clock)
{
    #region Public Methods

    /// <summary>Notes the wish.</summary>
    /// <param name="command">What the member typed.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// The wish; or why it is refused: trip not found, a missing identifier, invalid details, or an identifier already used.
    /// </returns>
    public async Task<Result<Wish>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await TripAccess.FindVisibleAsync(trips, groups, command.Caller, command.Trip, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Wish>(access.Error);
        }

        if (command.Id.Value == Guid.Empty)
        {
            return Result.Failure<Wish>(TripsErrors.Invalid(TripsErrors.ID_FIELD, TripsErrors.REQUIRED));
        }

        var created = Wish.Create(command.Id, command.Trip, command.Caller, clock.GetCurrentInstant(), command.Details);
        if (created.IsFailure || await wishes.TryAddAsync(created.Value, cancellationToken))
        {
            return created;
        }

        // Not kept: the identifier is used, or the trip was deleted meanwhile. Sent again, the same trip, author and
        // content are the same creation, wherever the wish was moved since.
        var wish = created.Value;
        var existing = await wishes.FindAsync(command.Id, cancellationToken);
        if (existing is null)
        {
            return Result.Failure<Wish>(TripsErrors.TripNotFound);
        }

        return existing.TripId == wish.TripId && existing.AuthorId == wish.AuthorId && existing.SaysTheSameAs(wish)
            ? Result.Success(existing)
            : Result.Failure<Wish>(TripsErrors.IdAlreadyUsed);
    }

    #endregion Public Methods

    #region Types

    /// <summary>What the member typed.</summary>
    /// <param name="Caller">The member, who becomes the author.</param>
    /// <param name="Id">The identifier of the wish, created by the caller.</param>
    /// <param name="Trip">The trip.</param>
    /// <param name="Details">The text, the note and the type.</param>
    public sealed record Command(UserId Caller, WishId Id, TripId Trip, WishDetails Details);

    #endregion Types
}
