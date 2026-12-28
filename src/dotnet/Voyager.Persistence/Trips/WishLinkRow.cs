namespace Voyager.Persistence.Trips;

/// <summary>
/// A link of a wish. It goes when the wish goes.
/// </summary>
internal sealed class WishLinkRow
{
    public string Address { get; set; } = string.Empty;

    public Guid AuthorId { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public Guid Id { get; set; }

    public string? Name { get; set; }

    public Guid WishId { get; set; }
}
