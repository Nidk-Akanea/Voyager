using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Gives the opinion of the caller on a wish, in place of the one they had, whatever the status of the wish. Any member
/// of the group of its trip may, for themselves only.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="board">Where their standing is kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class GiveWishOpinion(
    IWishRepository wishes,
    IWishBoardRepository board,
    ITripRepository trips,
    IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Gives the opinion.</summary>
    /// <param name="command">Which wish and what the member thinks of it.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, an opinion that does not exist, a comment too long or missing, or
    /// <see cref="TripsErrors.TooManyMustHaves"/>.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Id, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        var opinion = WishOpinion.Create(command.Caller, command.Level, command.Comment);
        if (opinion.IsFailure)
        {
            return Result.Failure<Unit>(opinion.Error);
        }

        if (await board.GiveOpinionAsync(command.Id, opinion.Value, cancellationToken))
        {
            return Result.Success();
        }

        // Only two reasons: the wish was deleted by another member meanwhile, or the caller has too many must-haves.
        return Result.Failure<Unit>(
            await wishes.FindAsync(command.Id, cancellationToken) is null
                ? TripsErrors.WishNotFound
                : TripsErrors.TooManyMustHaves);
    }

    #endregion Public Methods

    #region Types

    /// <summary>What the member thinks of a wish.</summary>
    /// <param name="Caller">The member, whose opinion it is.</param>
    /// <param name="Id">The wish.</param>
    /// <param name="Level">What they think.</param>
    /// <param name="Comment">What they typed with it; it replaces the comment they had, null or blank for none.</param>
    /// <remarks>
    /// Personal data: the text of a record would write the comment, in a log or in the message of a failed test.
    /// </remarks>
    public sealed record Command(UserId Caller, WishId Id, WishOpinionLevel Level, string? Comment)
    {
        /// <summary>The name of the type, and nothing of what it holds.</summary>
        /// <returns>The name of the type.</returns>
        public override string ToString() => $"{nameof(GiveWishOpinion)}.{nameof(Command)}";
    }

    #endregion Types
}
