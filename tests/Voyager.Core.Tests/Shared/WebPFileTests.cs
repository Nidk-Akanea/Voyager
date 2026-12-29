using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;

namespace Voyager.Core.Tests.Shared;

/// <summary>What the structure of a file says of it. A file comes from anyone: whatever it holds, reading it never fails.</summary>
[TestClass]
public sealed class WebPFileTests
{
    #region Fields

    // A half-transparent blue rectangle, as Chromium (Electron 44) wrote it from a canvas: with a color profile.
    private const string FROM_CHROMIUM =
        "UklGRrgCAABXRUJQVlA4WAoAAAAwAAAAKwEAxwAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3Nw" +
        "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" +
        "AAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJD" +
        "AAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBH" +
        "AEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAA" +
        "AADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBv" +
        "AGcAbABlACAASQBuAGMALgAgADIAMAAxADZBTFBIEgAAAAEHUK2ICAAo0v//FNH/1P+vAVZQOCCwAAAAsBAAnQEqLAHIAD5RKJJHI6Kh" +
        "oSAoAHAKCWlu4XaxHtwAABWbteLk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99" +
        "snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOP4AD+/85UH//9Ch/+hQ//Qof/Qof/7oMs4ZzAAAAAAAAA" +
        "AAA=";

    private static readonly WebPFile _image = new(WebPFileKind.Image, 640, 480);

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public void Read_FileWrittenByChromium_IsAnImage() =>
        WebPFile.Read(Convert.FromBase64String(FROM_CHROMIUM)).Should().Be(new WebPFile(WebPFileKind.Image, 300, 200));

    [TestMethod]
    public void Read_WithLossOrNot_WithTransparencyAndProfileOrNot_IsAnImage()
    {
        byte[][] files =
        [
            WebPBuilder.File(WebPBuilder.Drawing()),
            WebPBuilder.File(WebPBuilder.LossyDrawing()),
            WebPBuilder.File(WebPBuilder.Header(0), WebPBuilder.Drawing()),
            WebPBuilder.File(WebPBuilder.Header(0x10), ("ALPH", [1, 2, 3]), WebPBuilder.LossyDrawing()),
            WebPBuilder.File(WebPBuilder.Header(0x30), ("ICCP", new byte[456]), ("ALPH", [1]), WebPBuilder.LossyDrawing()),
        ];

        files.Select(file => WebPFile.Read(file)).Should().AllBeEquivalentTo(_image);
    }

    [TestMethod]
    [DataRow(1, 1)]
    [DataRow(16383, 1)]
    [DataRow(1, 16383)]
    public void Read_SmallestAndLargestSides_AreRead(int width, int height)
    {
        var expected = new WebPFile(WebPFileKind.Image, width, height);

        WebPFile.Read(WebPBuilder.Image(width, height)).Should().Be(expected);
        WebPFile.Read(WebPBuilder.File(WebPBuilder.LossyDrawing(width, height))).Should().Be(expected);
    }

    [TestMethod]
    [DataRow("EXIF", DisplayName = "where and when a photo was taken")]
    [DataRow("XMP ", DisplayName = "what a software wrote")]
    [DataRow("ANIM", DisplayName = "an animation")]
    [DataRow("NOTE", DisplayName = "a part that does not exist")]
    public void Read_PartNotNeededToDraw_IsHiddenData(string name)
    {
        byte[] hidden = [1, 2, 3, 4];
        byte[][] files =
        [
            WebPBuilder.File(WebPBuilder.Header(0), (name, hidden), WebPBuilder.Drawing()),
            WebPBuilder.File(WebPBuilder.Header(0), WebPBuilder.Drawing(), (name, hidden)),
            WebPBuilder.File((name, hidden), WebPBuilder.Drawing()),
        ];

        files.Select(file => WebPFile.Read(file).Kind).Should().AllBeEquivalentTo(WebPFileKind.HiddenData);
    }

    [TestMethod]
    [DataRow((byte)0x08, DisplayName = "EXIF")]
    [DataRow((byte)0x04, DisplayName = "XMP")]
    [DataRow((byte)0x02, DisplayName = "animation")]
    public void Read_HeaderAnnouncesHiddenData_IsHiddenData(byte flags) =>
        WebPFile.Read(WebPBuilder.File(WebPBuilder.Header(flags), WebPBuilder.Drawing()))
            .Kind.Should().Be(WebPFileKind.HiddenData);

    [TestMethod]
    public void Read_SecondImageOrOversizedProfile_IsHiddenData()
    {
        byte[][] files =
        [
            WebPBuilder.File(WebPBuilder.Header(0), WebPBuilder.Drawing(), WebPBuilder.Drawing()),
            WebPBuilder.File(WebPBuilder.Header(0x20), ("ICCP", new byte[5000]), WebPBuilder.Drawing()),
            WebPBuilder.File(WebPBuilder.Header(0x20), ("ICCP", [1]), ("ICCP", [1]), WebPBuilder.Drawing()),
        ];

        files.Select(file => WebPFile.Read(file).Kind).Should().AllBeEquivalentTo(WebPFileKind.HiddenData);
    }

    [TestMethod]
    public void Read_NotAnImage_IsSaidSo()
    {
        var image = WebPBuilder.Image();
        byte[][] files =
        [
            [],
            "not an image"u8.ToArray(),
            [0xFF, 0xD8, 0xFF, 0xE0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [.. image, 0],
            image[..^1],
            WebPBuilder.File(),
            WebPBuilder.File(WebPBuilder.Header(0)),
            WebPBuilder.File(WebPBuilder.Header(0, width: 641), WebPBuilder.Drawing()),
            WebPBuilder.File(("VP8X", [0]), WebPBuilder.Drawing()),
            WebPBuilder.File(("VP8L", [0x2F])),
            WebPBuilder.File(("VP8L", [0, 0, 0, 0, 0, 0])),
            WebPBuilder.File(("VP8 ", new byte[20])),
            WebPBuilder.File(WebPBuilder.LossyDrawing(0, 480)),
        ];

        files.Select(file => WebPFile.Read(file).Kind).Should().AllBeEquivalentTo(WebPFileKind.NotAnImage);
    }

    [TestMethod]
    public void Read_FileCutOrChangedAnywhere_NeverFails()
    {
        var file = Convert.FromBase64String(FROM_CHROMIUM);

        var reading = () =>
        {
            for (var index = 0; index < file.Length; index++)
            {
                WebPFile.Read(file.AsSpan(0, index)).Kind.Should().Be(WebPFileKind.NotAnImage);
                byte[] damaged = [.. file];
                damaged[index] ^= 0xFF;
                WebPFile.Read(damaged);
            }
        };

        reading.Should().NotThrow();
    }

    #endregion Public Methods
}
