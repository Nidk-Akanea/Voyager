using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The opinion of a member on a wish, one row for each. It goes when the wish goes.
/// </summary>
internal sealed class WishOpinionRow
{
    public string? Comment { get; set; }

    public WishOpinionLevel Level { get; set; }

    public Guid MemberId { get; set; }

    public Guid WishId { get; set; }
}
