using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// What the group adds to a wish while it works on it, all optional and saved apart from its text and its type
/// (<see cref="WishDetails"/>).
/// </summary>
/// <param name="Note">Its note, which has no text when there is none.</param>
/// <param name="Position">Where it is; null when the group did not say, or when its type has no position.</param>
/// <param name="Timing">When and for how long; <see cref="WishTiming.None"/> for a type that has none.</param>
/// <param name="Links">The links to web pages.</param>
/// <param name="Images">What is known of the images, without their files.</param>
/// <param name="Attachments">What is known of the attached files, without their content.</param>
/// <remarks>Personal data: the text of a record would write the position.</remarks>
public sealed record WishExtras(
    WishNote Note,
    GeoPoint? Position,
    WishTiming Timing,
    WishLinks Links,
    WishImages Images,
    WishAttachments Attachments)
{
    #region Fields

    /// <summary>What a new wish has: nothing.</summary>
    public static readonly WishExtras None =
        new(WishNote.None, null, WishTiming.None, WishLinks.None, WishImages.None, WishAttachments.None);

    #endregion Fields

    #region Public Methods

    /// <summary>The name of the type, and nothing of what it holds.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(WishExtras);

    #endregion Public Methods
}
