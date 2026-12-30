namespace Voyager.Persistence.Trips;

/// <summary>
/// The content of a file attached to a wish. In a table of its own, so that nothing reads it but who asks for it
/// (ADR-0023). It goes when the file goes.
/// </summary>
internal sealed class WishAttachmentFileRow
{
    public Guid AttachmentId { get; set; }

    public byte[] Content { get; set; } = [];
}
