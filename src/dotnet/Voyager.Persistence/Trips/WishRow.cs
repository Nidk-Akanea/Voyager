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

    public List<WishLinkRow> Links { get; } = [];

    public string? Note { get; set; }

    public List<WishOpinionRow> Opinions { get; } = [];

    public int Position { get; set; }

    public List<WishQuestionRow> Questions { get; } = [];

    public WishStatus Status { get; set; }

    public string Text { get; set; } = string.Empty;

    public Guid TripId { get; set; }
}
