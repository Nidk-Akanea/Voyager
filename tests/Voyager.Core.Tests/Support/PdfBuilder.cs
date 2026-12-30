using System.Buffers.Binary;

using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Support;

/// <summary>
/// Makes the files the tests attach: they start as a PDF does, which is all the server checks, and no reader would open
/// them.
/// </summary>
internal static class PdfBuilder
{
    #region Public Methods

    /// <summary>The bytes of a file. Two different seeds make two different files.</summary>
    public static byte[] Bytes(int seed = 0, int bytes = 64)
    {
        var content = new byte[bytes];
        "%PDF-1.7\n"u8.CopyTo(content);
        BinaryPrimitives.WriteInt32LittleEndian(content.AsSpan(9), seed);
        return content;
    }

    /// <summary>A file, checked.</summary>
    public static WishAttachmentFile File(int seed = 0, int bytes = 64) =>
        WishAttachmentFile.Read(Bytes(seed, bytes)).Value;

    #endregion Public Methods
}
