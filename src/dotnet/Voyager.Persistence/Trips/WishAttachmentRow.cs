namespace Voyager.Persistence.Trips;

/// <summary>
/// What is known of a file attached to a wish, without its content (<see cref="WishAttachmentFileRow"/>). It goes when
/// the wish goes.
/// </summary>
internal sealed class WishAttachmentRow
{
    public Guid AuthorId { get; set; }

    /// <summary>What it weighs, to weigh the files of a trip without reading them.</summary>
    public int ByteCount { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public string Fingerprint { get; set; } = string.Empty;

    public Guid Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public Guid WishId { get; set; }
}
