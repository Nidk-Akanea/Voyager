using System.Buffers.Binary;
using System.Text;

using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Support;

/// <summary>
/// Makes the files the tests send as images: their structure is that of a WebP file, but no one could draw them, which the
/// server does not do.
/// </summary>
internal static class WebPBuilder
{
    #region Public Methods

    /// <summary>The files of a small image. Two different seeds make two different images.</summary>
    public static WishImageFiles Files(int seed = 0, int bytes = 64) =>
        WishImageFiles.Read(Image(seed: seed, bytes: bytes), Image(32, 24, seed)).Value;

    /// <summary>A file with one image and nothing else.</summary>
    public static byte[] Image(int width = 640, int height = 480, int seed = 0, int bytes = 64) =>
        File(Drawing(width, height, seed, bytes));

    /// <summary>A file made of these parts, in this order.</summary>
    public static byte[] File(params (string Name, byte[] Content)[] parts)
    {
        var body = parts.SelectMany(part => Part(part.Name, part.Content)).ToArray();
        return [.. "RIFF"u8, .. LittleEndian(body.Length + 4), .. "WEBP"u8, .. body];
    }

    /// <summary>The part that announces the others: its flags, then the size of the image.</summary>
    public static (string Name, byte[] Content) Header(byte flags, int width = 640, int height = 480) =>
        ("VP8X", [flags, 0, 0, 0, .. LittleEndian(width - 1)[..3], .. LittleEndian(height - 1)[..3]]);

    /// <summary>The image itself, as the format without loss writes it.</summary>
    public static (string Name, byte[] Content) Drawing(int width = 640, int height = 480, int seed = 0, int bytes = 64)
    {
        var content = new byte[bytes];
        content[0] = 0x2F;
        BinaryPrimitives.WriteUInt32LittleEndian(content.AsSpan(1), (uint)((width - 1) | ((height - 1) << 14)));
        BinaryPrimitives.WriteInt32LittleEndian(content.AsSpan(5), seed);
        return ("VP8L", content);
    }

    /// <summary>The image itself, as the format with loss writes it.</summary>
    public static (string Name, byte[] Content) LossyDrawing(int width = 640, int height = 480) =>
        ("VP8 ", [0x10, 0, 0, 0x9D, 0x01, 0x2A, .. LittleEndian(width)[..2], .. LittleEndian(height)[..2], 1, 2, 3]);

    #endregion Public Methods

    #region Private Methods

    private static byte[] LittleEndian(int value)
    {
        var bytes = new byte[sizeof(int)];
        BinaryPrimitives.WriteInt32LittleEndian(bytes, value);
        return bytes;
    }

    private static IEnumerable<byte> Part(string name, byte[] content) =>
        [.. Encoding.ASCII.GetBytes(name), .. LittleEndian(content.Length), .. content, .. new byte[content.Length & 1]];

    #endregion Private Methods
}
