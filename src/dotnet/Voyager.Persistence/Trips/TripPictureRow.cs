namespace Voyager.Persistence.Trips;

/// <summary>
/// What is known of a picture of a trip, without its files (<see cref="TripPictureFileRow"/>). It goes when the trip goes.
/// </summary>
internal sealed class TripPictureRow
{
    public Guid AuthorId { get; set; }

    /// <summary>What its files weigh together, to weigh those of a trip without reading them.</summary>
    public int ByteCount { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public string Fingerprint { get; set; } = string.Empty;

    public Guid Id { get; set; }

    public Guid TripId { get; set; }
}
