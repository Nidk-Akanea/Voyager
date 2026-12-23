namespace Voyager.Core.Trips;

/// <summary>
/// The order in which a trip shows its wishes: the main list, each destination followed by the wishes attached to it.
/// </summary>
public static class WishList
{
    #region Public Methods

    /// <summary>
    /// Puts the wishes of a trip in the order they are shown.
    /// </summary>
    /// <param name="wishes">The wishes of one trip, each list in its order, as the storage gives them.</param>
    /// <returns>
    /// The main list in its order, each destination followed by its wishes in their order. A wish whose destination is
    /// not there, which the storage never gives, comes at the end rather than being lost.
    /// </returns>
    public static IReadOnlyList<Wish> Arrange(IEnumerable<Wish> wishes)
    {
        ArgumentNullException.ThrowIfNull(wishes);
        var all = wishes.ToList();
        var attached = all.Where(wish => wish.DestinationId is not null).ToLookup(wish => wish.DestinationId!.Value);
        var arranged = new List<Wish>(all.Count);
        foreach (var wish in all.Where(wish => wish.DestinationId is null))
        {
            arranged.Add(wish);
            arranged.AddRange(attached[wish.Id]);
        }

        if (arranged.Count < all.Count)
        {
            var placed = arranged.Select(wish => wish.Id).ToHashSet();
            arranged.AddRange(all.Where(wish => !placed.Contains(wish.Id)));
        }

        return arranged;
    }

    #endregion Public Methods
}
