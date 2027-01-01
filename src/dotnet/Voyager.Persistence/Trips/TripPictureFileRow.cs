using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// A file of a picture of a trip. In a table of its own, so that nothing reads it but who asks for it (ADR-0023). It goes
/// when the picture goes.
/// </summary>
internal sealed class TripPictureFileRow
{
    public byte[] Content { get; set; } = [];

    public Guid PictureId { get; set; }

    public ImageSize Size { get; set; }
}
