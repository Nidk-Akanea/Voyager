using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// The note of a wish, with the number of times it changed: a member who writes it says which one they read, so that no one
/// erases what another member wrote meanwhile without knowing it.
/// </summary>
/// <param name="Text">What it says; null for no note.</param>
/// <param name="Version">How many times it changed.</param>
public sealed record WishNote(FormattedText? Text, int Version)
{
    #region Fields

    /// <summary>The most characters of a note. The formatting does not count; a new line does.</summary>
    public const int MAXIMUM_LENGTH = 5000;

    /// <summary>What a new wish has.</summary>
    public static readonly WishNote None = new(null, 0);

    #endregion Fields

    #region Public Methods

    /// <summary>Checks what a member wrote.</summary>
    /// <param name="blocks">The blocks, as sent.</param>
    /// <returns>The text cleaned, null when nothing is left; or why it is refused.</returns>
    public static Result<FormattedText?> Validate(IReadOnlyList<FormattedBlock> blocks)
    {
        ArgumentNullException.ThrowIfNull(blocks);
        if (blocks.Any(block => !Enum.IsDefined(block.Kind)))
        {
            return Refuse(TripsErrors.MALFORMED);
        }

        // The pieces are counted too: thousands of accents, each in its own piece, make a single character for the reader.
        var text = FormattedText.Clean(blocks);
        return text is not null
            && (TextField.IsTooLong(text.ToPlainText(), MAXIMUM_LENGTH)
                || text.Blocks.Sum(block => block.Runs.Count) > MAXIMUM_LENGTH)
                ? Refuse(TripsErrors.TOO_LONG)
                : Result.Success(text);
    }

    /// <summary>
    /// Decides whether a member may write another text. It is the only place that says so: the storage runs it on what the
    /// previous change left.
    /// </summary>
    /// <param name="text">The new text, already checked; null to remove the note.</param>
    /// <param name="readVersion">The version the member read before writing.</param>
    /// <returns>
    /// The new note; this one when it already says so, such as for a change sent again; or
    /// <see cref="TripsErrors.NoteChanged"/>.
    /// </returns>
    public Result<WishNote> Change(FormattedText? text, int readVersion)
    {
        if (Equals(text, Text))
        {
            return Result.Success(this);
        }

        return readVersion == Version
            ? Result.Success(new WishNote(text, Version + 1))
            : Result.Failure<WishNote>(TripsErrors.NoteChanged);
    }

    #endregion Public Methods

    #region Private Methods

    private static Result<FormattedText?> Refuse(string reason) =>
        Result.Failure<FormattedText?>(TripsErrors.Invalid(TripsErrors.NOTE_FIELD, reason));

    #endregion Private Methods
}
