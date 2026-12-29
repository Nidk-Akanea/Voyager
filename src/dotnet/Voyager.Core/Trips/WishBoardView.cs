namespace Voyager.Core.Trips;

/// <summary>The board of the wishes of a trip, as a member sees it.</summary>
/// <param name="Columns">Every column, even empty, in the order shown.</param>
/// <param name="FileVolume">What the files of all its wishes weigh.</param>
public sealed record WishBoardView(IReadOnlyList<WishColumn> Columns, TripFileVolume FileVolume);
