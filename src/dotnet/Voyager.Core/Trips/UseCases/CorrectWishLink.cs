using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Changes the address and the name of a link of a wish: any member of the group of its trip may. The link keeps its author
/// and the date it was added. When another member changed it since the caller read it, nothing is written.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="links">Where their links are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class CorrectWishLink(
    IWishRepository wishes,
    IWishLinkRepository links,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Corrects the link.</summary>
    /// <param name="command">Which link and what the member typed.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, <see cref="TripsErrors.LinkNotFound"/>, an address missing, too long,
    /// that is not one of a web page or that holds a password, a name too long, or <see cref="TripsErrors.LinkChanged"/>.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        return await links.ChangeAsync(
            command.Wish,
            present => present.Correct(command.Link, command.Address, command.Name, command.Read),
            cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which link to correct, and what it becomes.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Link">The link.</param>
    /// <param name="Address">Its new address.</param>
    /// <param name="Name">Its new name; empty for none.</param>
    /// <param name="Read">What the member read before; null to replace whatever is there.</param>
    /// <remarks>
    /// Personal data: the text of a record would write what the member typed, in a log or in the message of a failed test.
    /// </remarks>
    public sealed record Command(
        UserId Caller,
        WishId Wish,
        WishLinkId Link,
        string? Address,
        string? Name,
        WishLinkText? Read = null)
    {
        /// <summary>The name of the type, and nothing of what it holds.</summary>
        /// <returns>The name of the type.</returns>
        public override string ToString() => $"{nameof(CorrectWishLink)}.{nameof(Command)}";
    }

    #endregion Types
}
