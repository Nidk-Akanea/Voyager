using System.Security.Cryptography;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// The content of a file attached to a wish: a PDF, kept as it is (ADR-0023). Kept apart from what is known of the file
/// (<see cref="WishAttachment"/>): listing the wishes never reads it. It never changes.
/// </summary>
/// <remarks>
/// Only its first bytes are checked, which tell a PDF from anything else whatever its name. A damaged PDF, or one
/// behind a password, is accepted: no one opens it here.
/// <para>Personal data: this is not a record, whose text could show it.</para>
/// </remarks>
public sealed class WishAttachmentFile
{
    #region Fields

    /// <summary>The most bytes of a file: 10 MiB.</summary>
    public const int MAXIMUM_BYTES = 10 * 1024 * 1024;

    #endregion Fields

    #region Private Constructors

    private WishAttachmentFile(ReadOnlyMemory<byte> content) => Content = content;

    #endregion Private Constructors

    #region Properties

    // What every PDF starts with. Some readers accept it a little further: a file that starts as something else, such
    // as a program, is not taken for a PDF here.
    private static ReadOnlySpan<byte> Signature => "%PDF-"u8;

    /// <summary>The bytes of the file.</summary>
    public ReadOnlyMemory<byte> Content { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>Checks the file the app sent.</summary>
    /// <param name="content">Its bytes, which no one writes to any more.</param>
    /// <returns>The file; or why it is refused: too heavy, or not a PDF.</returns>
    public static Result<WishAttachmentFile> Read(ReadOnlyMemory<byte> content)
    {
        if (content.Length > MAXIMUM_BYTES)
        {
            return Refuse(TripsErrors.TOO_LARGE);
        }

        return content.Span.StartsWith(Signature)
            ? Result.Success(new WishAttachmentFile(content))
            : Refuse(TripsErrors.NOT_A_PDF);

        static Result<WishAttachmentFile> Refuse(string reason) =>
            Result.Failure<WishAttachmentFile>(TripsErrors.Invalid(TripsErrors.ATTACHMENT_FIELD, reason));
    }

    /// <summary>
    /// What tells this file from any other: the same file always has the same one, and it says nothing of what it
    /// holds.
    /// </summary>
    /// <returns>A SHA-256, in hexadecimal.</returns>
    public string ComputeFingerprint() => Convert.ToHexStringLower(SHA256.HashData(Content.Span));

    #endregion Public Methods
}
