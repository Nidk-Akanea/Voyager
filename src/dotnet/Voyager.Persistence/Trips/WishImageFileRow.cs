using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// A file of an image of a wish. In a table of its own, so that nothing reads it but who asks for it (ADR-0023). It goes when
/// the image goes.
/// </summary>
internal sealed class WishImageFileRow
{
    public byte[] Content { get; set; } = [];

    public Guid ImageId { get; set; }

    public WishImageSize Size { get; set; }
}
