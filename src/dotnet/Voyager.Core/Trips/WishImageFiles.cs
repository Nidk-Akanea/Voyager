using System.Security.Cryptography;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// The files of an image of a wish: the one to look at, and its thumbnail. Kept apart from what is known of the image
/// (<see cref="WishImage"/>): listing the wishes never reads them. They never change: another image has other files.
/// </summary>
/// <remarks>Nothing tells the server that both show the same image: it does not draw them.</remarks>
public sealed class WishImageFiles
{
    #region Private Constructors

    private WishImageFiles(PreparedImage full, PreparedImage thumbnail)
    {
        Full = full;
        Thumbnail = thumbnail;
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>What both weigh together.</summary>
    public int ByteCount => Full.Content.Length + Thumbnail.Content.Length;

    /// <summary>The image to look at.</summary>
    public PreparedImage Full { get; }

    /// <summary>The small one of the lists.</summary>
    public PreparedImage Thumbnail { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>Checks the files the app sent.</summary>
    /// <param name="full">The bytes of the image to look at.</param>
    /// <param name="thumbnail">The bytes of its thumbnail.</param>
    /// <returns>The files; or why one of them is refused.</returns>
    public static Result<WishImageFiles> Read(ReadOnlyMemory<byte> full, ReadOnlyMemory<byte> thumbnail)
    {
        var checkedFull = PreparedImage.ReadFull(full);
        if (checkedFull.IsFailure)
        {
            return Result.Failure<WishImageFiles>(checkedFull.Error);
        }

        var checkedThumbnail = PreparedImage.ReadThumbnail(thumbnail);
        return checkedThumbnail.IsFailure
            ? Result.Failure<WishImageFiles>(checkedThumbnail.Error)
            : Result.Success(new WishImageFiles(checkedFull.Value, checkedThumbnail.Value));
    }

    /// <summary>
    /// What tells these files from any others: the same files always have the same one, and it says nothing of what they
    /// show.
    /// </summary>
    /// <returns>A SHA-256, in hexadecimal.</returns>
    public string ComputeFingerprint()
    {
        // The two hashes, not the two files, one after the other: where the first file ends then counts.
        Span<byte> hashes = stackalloc byte[2 * SHA256.HashSizeInBytes];
        SHA256.HashData(Full.Content.Span, hashes);
        SHA256.HashData(Thumbnail.Content.Span, hashes[SHA256.HashSizeInBytes..]);
        return Convert.ToHexStringLower(SHA256.HashData(hashes));
    }

    #endregion Public Methods
}
