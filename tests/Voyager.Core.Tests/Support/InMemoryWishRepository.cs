using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Support;

/// <summary>
/// The wishes of the test, as the port promises: one list for all trips, whose order gives the order of each list (the
/// main list of a trip, the list of each destination), and changes that keep a wish attached only to a destination.
/// It keeps the standing of the wishes too: the two ports share their promises.
/// </summary>
/// <param name="trips">The trips of the same test: a wish is kept only in one of them.</param>
internal sealed class InMemoryWishRepository(InMemoryTripRepository trips) : IWishRepository, IWishBoardRepository
{
    #region Fields

    private readonly List<Wish> _wishes = [];

    #endregion Fields

    #region Properties

    public IReadOnlyList<Wish> All => _wishes;

    /// <summary>
    /// What another member does right before the next change (all but an addition and a deletion); it happens once.
    /// </summary>
    public Func<Task>? BeforeNextChange { get; set; }

    #endregion Properties

    #region Public Methods

    public void Add(Wish wish) => _wishes.Add(wish);

    public async Task<bool> AttachAsync(WishId wish, WishId destination, CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        var found = Find(wish);
        var target = Find(destination);
        if (found is null
            || target is null
            || found.TripId != target.TripId
            || !target.CanHoldWishes
            || !found.CanBeAttached)
        {
            return false;
        }

        if (found.DestinationId != destination)
        {
            PutLast(found, destination);
        }

        return true;
    }

    public async Task<bool> ChangeStatusAsync(WishId wish, WishStatus status, bool confirmed, CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found
            || !found.Standing.CanBecome(status)
            || (!confirmed && found.Standing.NeedsConfirmation(status)))
        {
            return false;
        }

        Replace(With(found, new WishStanding(status, found.Standing.Opinions)));
        return true;
    }

    public Task DeleteAsync(WishId id, CancellationToken cancellationToken)
    {
        if (Find(id) is { } wish)
        {
            _wishes.Remove(wish);
            DetachAllFrom(id);
        }

        return Task.CompletedTask;
    }

    public void DeleteTrip(TripId trip) => _wishes.RemoveAll(wish => wish.TripId == trip);

    public async Task<bool> DetachAsync(WishId wish, CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found)
        {
            return false;
        }

        if (found.DestinationId is not null)
        {
            PutLast(found, destination: null);
        }

        return true;
    }

    public Wish? Find(WishId id) => _wishes.Find(wish => wish.Id == id);

    public Task<Wish?> FindAsync(WishId id, CancellationToken cancellationToken) => Task.FromResult(Find(id));

    public async Task<bool> GiveOpinionAsync(WishId wish, WishOpinion opinion, CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found || !WishBoard.Allows(_wishes.Where(other => other.TripId == found.TripId), found, opinion))
        {
            return false;
        }

        var others = found.Standing.Opinions.Where(other => other.MemberId != opinion.MemberId);
        Replace(With(found, new WishStanding(found.Standing.Status, others.Append(opinion))));
        return true;
    }

    public Task<IReadOnlyList<Wish>> ListByTripAsync(TripId trip, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Wish>>([.. _wishes.Where(wish => wish.TripId == trip)]);

    public async Task<bool> MoveAsync(WishId wish, int position, CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found)
        {
            return false;
        }

        _wishes.Remove(found);
        var list = _wishes
            .Where(other => other.TripId == found.TripId && other.DestinationId == found.DestinationId)
            .ToList();

        // Before the wish now at that place; past the end, right after the last of its list.
        var index = position < list.Count ? _wishes.IndexOf(list[position])
            : list.Count > 0 ? _wishes.IndexOf(list[^1]) + 1
            : _wishes.Count;
        _wishes.Insert(index, found);
        return true;
    }

    public Task<bool> TryAddAsync(Wish wish, CancellationToken cancellationToken)
    {
        if (Find(wish.Id) is not null || trips.Find(wish.TripId) is null)
        {
            return Task.FromResult(false);
        }

        _wishes.Add(wish);
        return Task.FromResult(true);
    }

    public async Task UpdateAsync(WishId id, WishDetails details, CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        var index = _wishes.FindIndex(wish => wish.Id == id);
        if (index < 0)
        {
            return;
        }

        var before = _wishes[index];
        var after = Wish.Restore(
            before.Id, before.TripId, before.AuthorId, before.CreatedAt, details, before.DestinationId, before.Standing);
        _wishes[index] = after;
        if (after.DestinationId is not null && !after.CanBeAttached)
        {
            PutLast(after, destination: null);
        }

        if (!after.CanHoldWishes)
        {
            DetachAllFrom(id);
        }
    }

    public async Task<bool> WithdrawOpinionAsync(WishId wish, UserId member, CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found)
        {
            return false;
        }

        var others = found.Standing.Opinions.Where(opinion => opinion.MemberId != member);
        Replace(With(found, new WishStanding(found.Standing.Status, others)));
        return true;
    }

    #endregion Public Methods

    #region Private Methods

    private static Wish With(Wish wish, WishStanding standing) => With(wish, wish.DestinationId, standing);

    private static Wish With(Wish wish, WishId? destination, WishStanding standing) =>
        Wish.Restore(
            wish.Id,
            wish.TripId,
            wish.AuthorId,
            wish.CreatedAt,
            new WishDetails(wish.Text, wish.Note, wish.Kind),
            destination,
            standing);

    private void DetachAllFrom(WishId destination)
    {
        foreach (var attached in _wishes.Where(wish => wish.DestinationId == destination).ToList())
        {
            PutLast(attached, destination: null);
        }
    }

    private async Task OtherMemberAsync()
    {
        var change = BeforeNextChange;
        BeforeNextChange = null;
        if (change is not null)
        {
            await change();
        }
    }

    // At the end of the global list, so at the end of its new list.
    private void PutLast(Wish wish, WishId? destination)
    {
        _wishes.RemoveAll(other => other.Id == wish.Id);
        _wishes.Add(With(wish, destination, wish.Standing));
    }

    private void Replace(Wish wish) => _wishes[_wishes.FindIndex(other => other.Id == wish.Id)] = wish;

    #endregion Private Methods
}
