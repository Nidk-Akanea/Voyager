namespace Voyager.Persistence.Trips;

/// <summary>
/// What is known of an image of a wish, without its files (<see cref="WishImageFileRow"/>). It goes when the wish goes.
/// </summary>
internal sealed class WishImageRow
{
    public Guid AuthorId { get; set; }

    /// <summary>What its files weigh together, to weigh those of a trip without reading them.</summary>
    public int ByteCount { get; set; }

    public string? Caption { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public string Fingerprint { get; set; } = string.Empty;

    public int Height { get; set; }

    public Guid Id { get; set; }

    public int Width { get; set; }

    public Guid WishId { get; set; }
}
