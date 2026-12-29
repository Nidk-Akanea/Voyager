using System.Buffers.Binary;

namespace Voyager.Core.Shared;

/// <summary>
/// What the structure of a WebP file says, without drawing the image: its size, and whether it only holds what is needed to
/// draw one still image. The format is a list of parts, each with a name of four characters and a length
/// (<see href="https://developers.google.com/speed/webp/docs/riff_container"/>).
/// </summary>
/// <remarks>
/// The parts are allowed by name: any other is refused, so that a file cannot carry what the format does not name yet. The
/// server never draws the images, whose content comes from anyone (ADR-0023).
/// </remarks>
/// <param name="Kind">What the file is.</param>
/// <param name="Width">Its width in pixels, for an image to keep; 0 otherwise.</param>
/// <param name="Height">Its height in pixels, for an image to keep; 0 otherwise.</param>
public readonly record struct WebPFile(WebPFileKind Kind, int Width, int Height)
{
    #region Fields

    // Longer than any profile a browser writes (less than 1 KiB): a longer one could carry anything.
    private const int MAXIMUM_COLOR_PROFILE_BYTES = 4 * 1024;

    private const int FILE_HEADER_BYTES = 12;
    private const int PART_HEADER_BYTES = 8;
    private const int EXTENDED_HEADER_BYTES = 10;
    private const int LOSSY_HEADER_BYTES = 10;
    private const int LOSSLESS_HEADER_BYTES = 5;

    // The flags of the extended header for metadata (EXIF and XMP) and for an animation.
    private const int HIDDEN_DATA_FLAGS = 0x08 | 0x04 | 0x02;

    private const int SIDE_MASK = 0x3FFF;

    #endregion Fields

    #region Public Methods

    /// <summary>
    /// Reads the structure of a file.
    /// </summary>
    /// <param name="content">The bytes of the file.</param>
    /// <returns>What it is.</returns>
    public static WebPFile Read(ReadOnlySpan<byte> content)
    {
        // Bytes after the end the file announces would be hidden too: the length must be exact.
        if (content.Length < FILE_HEADER_BYTES
            || !content[..4].SequenceEqual("RIFF"u8)
            || !content[8..FILE_HEADER_BYTES].SequenceEqual("WEBP"u8)
            || BinaryPrimitives.ReadUInt32LittleEndian(content[4..]) != content.Length - PART_HEADER_BYTES)
        {
            return NotAnImage();
        }

        (int Width, int Height)? announced = null;
        (int Width, int Height)? drawn = null;
        var (hasProfile, hasTransparency) = (false, false);
        for (var rest = content[FILE_HEADER_BYTES..]; rest.Length > 0;)
        {
            if (drawn is not null)
            {
                // The image comes last: nothing after it is needed to draw it.
                return HiddenData();
            }

            if (!TryTakePart(ref rest, out var name, out var part))
            {
                return NotAnImage();
            }

            if (name.SequenceEqual("VP8X"u8) && announced is null && !hasProfile && !hasTransparency)
            {
                if (part.Length != EXTENDED_HEADER_BYTES)
                {
                    return NotAnImage();
                }

                if ((part[0] & HIDDEN_DATA_FLAGS) != 0)
                {
                    return HiddenData();
                }

                announced = (ReadUInt24(part[4..]) + 1, ReadUInt24(part[7..]) + 1);
            }
            else if (name.SequenceEqual("ICCP"u8)
                && announced is not null
                && !hasProfile
                && part.Length <= MAXIMUM_COLOR_PROFILE_BYTES)
            {
                hasProfile = true;
            }
            else if (name.SequenceEqual("ALPH"u8) && announced is not null && !hasTransparency)
            {
                hasTransparency = true;
            }
            else if (name.SequenceEqual("VP8 "u8) || name.SequenceEqual("VP8L"u8))
            {
                drawn = name[3] == 'L' ? ReadLossless(part) : ReadLossy(part);
                if (drawn is null)
                {
                    return NotAnImage();
                }
            }
            else
            {
                return HiddenData();
            }
        }

        return drawn is { } size && (announced is null || announced == size)
            ? new WebPFile(WebPFileKind.Image, size.Width, size.Height)
            : NotAnImage();
    }

    #endregion Public Methods

    #region Private Methods

    private static WebPFile HiddenData() => new(WebPFileKind.HiddenData, 0, 0);

    private static WebPFile NotAnImage() => new(WebPFileKind.NotAnImage, 0, 0);

    // One byte of signature, then 14 bits for each side, less one.
    private static (int Width, int Height)? ReadLossless(ReadOnlySpan<byte> part)
    {
        if (part.Length < LOSSLESS_HEADER_BYTES || part[0] != 0x2F)
        {
            return null;
        }

        var bits = BinaryPrimitives.ReadUInt32LittleEndian(part[1..]);
        return ((int)(bits & SIDE_MASK) + 1, (int)((bits >> 14) & SIDE_MASK) + 1);
    }

    // Three bytes that describe the frame, whose first bit is 0 for an image that needs no other one, a signature of three,
    // then 14 bits for each side.
    private static (int Width, int Height)? ReadLossy(ReadOnlySpan<byte> part)
    {
        if (part.Length < LOSSY_HEADER_BYTES
            || (part[0] & 1) != 0
            || !part[3..6].SequenceEqual((ReadOnlySpan<byte>)[0x9D, 0x01, 0x2A]))
        {
            return null;
        }

        var width = BinaryPrimitives.ReadUInt16LittleEndian(part[6..]) & SIDE_MASK;
        var height = BinaryPrimitives.ReadUInt16LittleEndian(part[8..]) & SIDE_MASK;
        return width > 0 && height > 0 ? (width, height) : null;
    }

    private static int ReadUInt24(ReadOnlySpan<byte> bytes) => bytes[0] | (bytes[1] << 8) | (bytes[2] << 16);

    // Takes the next part away from the rest. A part of an odd length is followed by a byte that is not counted.
    private static bool TryTakePart(ref ReadOnlySpan<byte> rest, out ReadOnlySpan<byte> name, out ReadOnlySpan<byte> part)
    {
        name = default;
        part = default;
        if (rest.Length < PART_HEADER_BYTES)
        {
            return false;
        }

        name = rest[..4];
        var length = BinaryPrimitives.ReadUInt32LittleEndian(rest[4..]);
        var padded = PART_HEADER_BYTES + (long)length + (length & 1);
        if (padded > rest.Length)
        {
            return false;
        }

        part = rest.Slice(PART_HEADER_BYTES, (int)length);
        rest = rest[(int)padded..];
        return true;
    }

    #endregion Private Methods
}
