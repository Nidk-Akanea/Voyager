using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Changes the note of a wish, whatever its type and its status: any member of the group of its trip may. When another
/// member changed it since the caller read it, nothing is written: the caller sees the other text, then decides.
/// </summary>
/// <param name="wishes">Where the wishes are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class ChangeWishNote(IWishRepository wishes, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Changes the note.</summary>
    /// <param name="command">Which wish, and what the member wrote.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing; or why it is refused: wish not found, a note that is refused (<see cref="WishNote.Validate"/>), or
    /// <see cref="TripsErrors.NoteChanged"/>.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await WishAccess.FindVisibleAsync(wishes, trips, groups, command.Caller, command.Wish, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        var text = WishNote.Validate(command.Blocks);
        return text.IsFailure
            ? Result.Failure<Unit>(text.Error)
            : await wishes.ChangeNoteAsync(command.Wish, text.Value, command.ReadVersion, cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which wish, and what the member wrote.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Wish">The wish.</param>
    /// <param name="Blocks">The note, not checked yet; nothing in it removes the note.</param>
    /// <param name="ReadVersion">The version of the note the member read before writing.</param>
    public sealed record Command(UserId Caller, WishId Wish, IReadOnlyList<FormattedBlock> Blocks, int ReadVersion);

    #endregion Types
}
