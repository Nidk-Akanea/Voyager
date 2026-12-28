using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// Where the links of the wishes are kept. <see cref="IWishRepository"/> gives them back with each wish.
/// </summary>
/// <remarks>
/// The same promises as <see cref="IWishBoardRepository"/>: the changes of the wishes of one trip, those of the four
/// ports together, are applied one after the other. Two members who each add a link at the same time keep both. Deleting a
/// wish deletes its links.
/// </remarks>
public interface IWishLinkRepository
{
    /// <summary>
    /// Changes the links of a wish, as a single change that decides on what the previous one left.
    /// </summary>
    /// <param name="wish">The wish.</param>
    /// <param name="change">
    /// Gives the links as they must be, from those of the wish; or why the change is refused. It only computes, and may run
    /// without its result being kept. A link it does not change is given back as it is.
    /// </param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once the links are kept; else, with nothing written, the refusal of the change,
    /// <see cref="TripsErrors.WishNotFound"/> when the wish is gone, or <see cref="TripsErrors.IdAlreadyUsed"/> when the
    /// identifier of a new link is that of a link of another wish.
    /// </returns>
    Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishLinks, Result<WishLinks>> change,
        CancellationToken cancellationToken);
}
