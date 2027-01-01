using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// Where the wishes are kept. Implemented by the storage of the server, which several members use at the same time: what
/// a method promises holds even then. A change touches only what it is about, and no wish is ever lost or duplicated.
/// </summary>
/// <remarks>
/// The wishes of a trip form lists: the main list, and the list of each destination. A wish is in exactly one of them,
/// at one position. An attached wish always has a type that allows it (<see cref="Wish.CanBeAttached"/>), and its
/// destination is always a place of the same trip: each change keeps it so.
/// <para>
/// The changes of the wishes of one trip are applied one after the other, never interleaved, even when members send
/// them at the same time: an attachment and a change of type of its destination, or two additions at the end of a list,
/// cannot both see the state before the other. The changes of different trips do not wait for each other.
/// </para>
/// </remarks>
public interface IWishRepository
{
    /// <summary>
    /// Attaches a wish to a destination, at the end of the destination's list, as a single change that checks again that
    /// both are still in the same trip, that the destination still holds wishes (<see cref="Wish.CanHoldWishes"/>) and
    /// that the wish may still be attached (<see cref="Wish.CanBeAttached"/>). A wish already attached to that destination
    /// keeps its position.
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="destination">The destination.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>True when the wish is attached; false when the check failed, and nothing changed.</returns>
    Task<bool> AttachAsync(WishId wish, WishId destination, CancellationToken cancellationToken);

    /// <summary>
    /// Changes the note of a wish, as a single change that checks again that it is still the one its writer read
    /// (<see cref="WishNote.Change"/>).
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="text">The new text, already checked; null to remove the note.</param>
    /// <param name="readVersion">The version of the note its writer read.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once it is changed; else, with nothing written, <see cref="TripsErrors.WishNotFound"/> when the wish is gone,
    /// or <see cref="TripsErrors.NoteChanged"/>.
    /// </returns>
    Task<Result<Unit>> ChangeNoteAsync(
        WishId wish,
        FormattedText? text,
        int readVersion,
        CancellationToken cancellationToken);

    /// <summary>
    /// Changes the position of a wish, as a single change that checks again that its type still has one
    /// (<see cref="Wish.CanHavePosition"/>).
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="position">Its new position; null to remove it, whatever its type.</param>
    /// <param name="read">The position the member read before; null when they did not say: the last writing then wins.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once it is changed; else, with nothing written, <see cref="TripsErrors.WishNotFound"/> when the wish is gone,
    /// <see cref="TripsErrors.CannotHavePosition"/> or <see cref="TripsErrors.PositionChanged"/>.
    /// </returns>
    Task<Result<Unit>> ChangePositionAsync(
        WishId wish,
        GeoPoint? position,
        ReadValue<GeoPoint?>? read,
        CancellationToken cancellationToken);

    /// <summary>
    /// Changes the period and the duration of a wish, both of them, as a single change that checks again that its type
    /// still has them (<see cref="Wish.CanHaveTiming"/>).
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="timing">The new ones, already checked; <see cref="WishTiming.None"/> to remove them, whatever its type.</param>
    /// <param name="read">Those the member read before (<see cref="WishTiming.Change"/>); null when they did not say.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once they are changed; else, with nothing written, <see cref="TripsErrors.WishNotFound"/> when the wish is
    /// gone, <see cref="TripsErrors.CannotHaveTiming"/>, or the refusal of <see cref="WishTiming.Change"/>.
    /// </returns>
    Task<Result<Unit>> ChangeTimingAsync(
        WishId wish,
        WishTiming timing,
        WishTiming? read,
        CancellationToken cancellationToken);

    /// <summary>
    /// Deletes a wish. The wishes attached to it are detached in the same change: they go to the end of the main list,
    /// in their order.
    /// </summary>
    /// <param name="id">The wish. Nothing happens when it is gone.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>A task that ends once the wish is gone.</returns>
    Task DeleteAsync(WishId id, CancellationToken cancellationToken);

    /// <summary>Detaches a wish from its destination: it goes to the end of the main list.</summary>
    /// <param name="wish">The wish. Nothing happens when it is attached to nothing.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>True once the wish is in the main list; false when it is gone.</returns>
    Task<bool> DetachAsync(WishId wish, CancellationToken cancellationToken);

    /// <summary>Finds a wish.</summary>
    /// <param name="id">The wish.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>The wish, or null when there is none.</returns>
    Task<Wish?> FindAsync(WishId id, CancellationToken cancellationToken);

    /// <summary>Lists the wishes of a trip.</summary>
    /// <param name="trip">The trip.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>The wishes, each list in its order (<see cref="WishList.Arrange"/> puts them in the order shown).</returns>
    Task<IReadOnlyList<Wish>> ListByTripAsync(TripId trip, CancellationToken cancellationToken);

    /// <summary>
    /// Moves a wish to another place in its list, as a single change: the others keep their order.
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="position">Its new place in its list, from 0; past the end, it goes last.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>True once the wish is at its place; false when it is gone.</returns>
    Task<bool> MoveAsync(WishId wish, int position, CancellationToken cancellationToken);

    /// <summary>
    /// Keeps a new wish at the end of the main list of its trip, unless its identifier is used or its trip is gone: the
    /// check and the writing are one change, and none fails with an exception.
    /// </summary>
    /// <param name="wish">The wish, attached to nothing.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>True when the wish is kept; false when its identifier is already used or its trip is gone.</returns>
    Task<bool> TryAddAsync(Wish wish, CancellationToken cancellationToken);

    /// <summary>
    /// Changes the text and the type of a wish, and only those. In the same change, what the new type no longer allows is
    /// undone: a wish that is no longer a place lets go of the wishes attached to it, and an attached wish that may no
    /// longer be is detached, both to the end of the main list; and a wish loses the position, or the period and the
    /// duration, that its new type does not have.
    /// </summary>
    /// <param name="id">The wish.</param>
    /// <param name="details">The new details, already checked.</param>
    /// <param name="read">Those the member read before (<see cref="WishDetails.Change"/>); null when they did not say.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once the wish is changed; else, with nothing written, <see cref="TripsErrors.WishNotFound"/> when it is
    /// gone, or the refusal of <see cref="WishDetails.Change"/>.
    /// </returns>
    Task<Result<Unit>> UpdateAsync(
        WishId id,
        WishDetails details,
        WishDetails? read,
        CancellationToken cancellationToken);
}
