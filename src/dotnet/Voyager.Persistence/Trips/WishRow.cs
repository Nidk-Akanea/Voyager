using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// A wish as the table keeps it. Its place orders it in its list: the main list of the trip, or the list of its
/// destination.
/// </summary>
internal sealed class WishRow
{
    public List<WishAttachmentRow> Attachments { get; } = [];

    public Guid AuthorId { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public Guid? DestinationId { get; set; }

    /// <summary>The number of days, for the kind that has one; null for any other.</summary>
    public int? DurationDays { get; set; }

    /// <summary>How its duration is said; null for none.</summary>
    public WishDurationKind? DurationKind { get; set; }

    public Guid Id { get; set; }

    public List<WishImageRow> Images { get; } = [];

    public WishKind Kind { get; set; }

    /// <summary>The latitude of its position; null, with the longitude, for none.</summary>
    public decimal? Latitude { get; set; }

    public List<WishLinkRow> Links { get; } = [];

    public decimal? Longitude { get; set; }

    /// <summary>What its note says, as <see cref="FormattedTextJson"/> writes it; null for none.</summary>
    public string? Note { get; set; }

    /// <summary>How many times its note changed.</summary>
    public int NoteVersion { get; set; }

    public List<WishOpinionRow> Opinions { get; } = [];

    /// <summary>The month of its period; null for none, and always null with a season.</summary>
    public int? PeriodMonth { get; set; }

    /// <summary>The season of its period; null for none.</summary>
    public WishSeason? PeriodSeason { get; set; }

    /// <summary>The year of its period; null for any. Without a season nor a month either, there is no period.</summary>
    public int? PeriodYear { get; set; }

    /// <summary>Its place in its list, not where it is on the map.</summary>
    public int Position { get; set; }

    public List<WishQuestionRow> Questions { get; } = [];

    public WishStatus Status { get; set; }

    public string Text { get; set; } = string.Empty;

    public Guid TripId { get; set; }
}
