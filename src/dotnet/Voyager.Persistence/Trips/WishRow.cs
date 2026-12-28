using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// A wish as the table keeps it. Its place orders it in its list: the main list of the trip, or the list of its
/// destination.
/// </summary>
internal sealed class WishRow
{
    public Guid AuthorId { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public Guid? DestinationId { get; set; }

    public Guid Id { get; set; }

    public WishKind Kind { get; set; }

    /// <summary>The latitude of its position; null, with the longitude, for none.</summary>
    public decimal? Latitude { get; set; }

    public List<WishLinkRow> Links { get; } = [];

    public decimal? Longitude { get; set; }

    public string? Note { get; set; }

    public List<WishOpinionRow> Opinions { get; } = [];

    /// <summary>Its place in its list, not where it is on the map.</summary>
    public int Position { get; set; }

    public List<WishQuestionRow> Questions { get; } = [];

    public WishStatus Status { get; set; }

    public string Text { get; set; } = string.Empty;

    public Guid TripId { get; set; }
}
