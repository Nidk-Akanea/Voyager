namespace Voyager.Core.Trips;

/// <summary>
/// A column of the board: the wishes of one status.
/// </summary>
/// <param name="Status">The status.</param>
/// <param name="NextStatuses">The statuses its wishes can take from there, in the order of the board.</param>
/// <param name="Wishes">The wishes, in the order shown.</param>
public sealed record WishColumn(WishStatus Status, IReadOnlyList<WishStatus> NextStatuses, IReadOnlyList<BoardWish> Wishes);
