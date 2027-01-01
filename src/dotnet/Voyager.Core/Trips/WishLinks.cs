using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// The links of a wish, in the order they were added. Every member of the group adds, corrects and removes them, whatever
/// the type and the status of the wish. It is immutable: each change makes another list, or says why it is refused.
/// </summary>
public sealed class WishLinks
{
    #region Fields

    /// <summary>The most links of a wish.</summary>
    public const int MAXIMUM_COUNT = 10;

    /// <summary>No link.</summary>
    public static readonly WishLinks None = new([]);

    #endregion Fields

    #region Public Constructors

    /// <summary>Gathers links that were already checked.</summary>
    /// <param name="links">The links, in any order.</param>
    public WishLinks(IEnumerable<WishLink> links) =>
        All = [.. links.OrderBy(link => link.CreatedAt).ThenBy(link => link.Id.Value)];

    #endregion Public Constructors

    #region Properties

    /// <summary>The links, in the order they were added.</summary>
    public IReadOnlyList<WishLink> All { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>Adds a link. Sent again, the same link changes nothing.</summary>
    /// <param name="link">The link, already checked.</param>
    /// <returns>
    /// The links with this one; these when it is already there; or <see cref="TripsErrors.IdAlreadyUsed"/> or
    /// <see cref="TripsErrors.TooManyLinks"/>.
    /// </returns>
    public Result<WishLinks> Add(WishLink link)
    {
        ArgumentNullException.ThrowIfNull(link);
        if (Find(link.Id) is { } existing)
        {
            return existing.AuthorId == link.AuthorId && existing.SaysTheSameAs(link)
                ? Result.Success(this)
                : Result.Failure<WishLinks>(TripsErrors.IdAlreadyUsed);
        }

        return All.Count < MAXIMUM_COUNT
            ? Result.Success(new WishLinks(All.Append(link)))
            : Result.Failure<WishLinks>(TripsErrors.TooManyLinks);
    }

    /// <summary>Changes the address and the name of a link. Any member may.</summary>
    /// <param name="id">The link.</param>
    /// <param name="address">The address the member typed.</param>
    /// <param name="name">The name they typed; empty for none.</param>
    /// <param name="read">What they read before; null when they did not say: the last change then wins.</param>
    /// <returns>
    /// The links with this one corrected; these when nothing changes; or <see cref="TripsErrors.LinkNotFound"/>, why the
    /// address or the name is refused, or <see cref="TripsErrors.LinkChanged"/>.
    /// </returns>
    public Result<WishLinks> Correct(WishLinkId id, string? address, string? name, WishLinkText? read = null)
    {
        if (Find(id) is not { } link)
        {
            return Result.Failure<WishLinks>(TripsErrors.LinkNotFound);
        }

        var corrected = link.Correct(address, name);
        if (corrected.IsFailure)
        {
            return Result.Failure<WishLinks>(corrected.Error);
        }

        var merged = ReadValue.Merge(
            link.Says, corrected.Value.Says, read is null ? null : new(read), TripsErrors.LinkChanged);
        if (merged.IsFailure)
        {
            return Result.Failure<WishLinks>(merged.Error);
        }

        return Result.Success(
            merged.Value == link.Says ? this : new WishLinks(All.Select(other => other.Id == id ? corrected.Value : other)));
    }

    /// <summary>Removes a link. Any member may.</summary>
    /// <param name="id">The link.</param>
    /// <param name="read">What the member read before; null when they did not say: it is removed whatever it says.</param>
    /// <returns>
    /// The links without this one; or <see cref="TripsErrors.LinkNotFound"/> when another member already removed it, or
    /// <see cref="TripsErrors.LinkChanged"/>.
    /// </returns>
    public Result<WishLinks> Remove(WishLinkId id, WishLinkText? read = null)
    {
        if (Find(id) is not { } link)
        {
            return Result.Failure<WishLinks>(TripsErrors.LinkNotFound);
        }

        return ReadValue.IsOutdated(link.Says, read is null ? null : new(read))
            ? Result.Failure<WishLinks>(TripsErrors.LinkChanged)
            : Result.Success(new WishLinks(All.Where(other => other.Id != id)));
    }

    #endregion Public Methods

    #region Private Methods

    private WishLink? Find(WishLinkId id) => All.FirstOrDefault(link => link.Id == id);

    #endregion Private Methods
}
