using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Adds a link to a wish: any member of the group of its trip may, and becomes its author. Sent again, with the same
/// identifier, address and name, it works as the first time.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="links">Where their links are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
/// <param name="clock">The clock of the server.</param>
public sealed class AddWishLink(
    IWishRepository wishes,
    IWishLinkRepository links,
    ITripRepository trips,
    IGroupMembership groups,
    IClock clock)
{
    #region Public Methods

    /// <summary>Adds the link.</summary>
    /// <param name="command">What the member typed.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, a missing identifier, an address missing, too long, that is not one of
    /// a web page or that holds a password, a name too long, <see cref="TripsErrors.TooManyLinks"/> or
    /// <see cref="TripsErrors.IdAlreadyUsed"/>.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        var link = WishLink.Create(
            command.Id, command.Caller, clock.GetCurrentInstant(), command.Address, command.Name);
        return link.IsFailure
            ? Result.Failure<Unit>(link.Error)
            : await links.ChangeAsync(command.Wish, present => present.Add(link.Value), cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>What the member typed.</summary>
    /// <param name="Caller">The member, who becomes the author.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Id">The identifier of the link, created by the caller.</param>
    /// <param name="Address">The address of the page.</param>
    /// <param name="Name">What to call it; empty for none.</param>
    /// <remarks>
    /// Personal data: the text of a record would write what the member typed, in a log or in the message of a failed test.
    /// </remarks>
    public sealed record Command(UserId Caller, WishId Wish, WishLinkId Id, string? Address, string? Name)
    {
        /// <summary>The name of the type, and nothing of what it holds.</summary>
        /// <returns>The name of the type.</returns>
        public override string ToString() => $"{nameof(AddWishLink)}.{nameof(Command)}";
    }

    #endregion Types
}
