using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Support;

/// <summary>
/// The wishes of the test, as the port promises: one list for all trips, whose order gives the order of each list (the
/// main list of a trip, the list of each destination), and changes that keep a wish attached only to a destination.
/// It keeps the standing of the wishes too: the six ports share their promises.
/// </summary>
/// <param name="trips">The trips of the same test: a wish is kept only in one of them.</param>
internal sealed class InMemoryWishRepository(InMemoryTripRepository trips)
    : IWishRepository, IWishBoardRepository, IWishQuestionRepository, IWishLinkRepository, IWishImageRepository,
        IWishAttachmentRepository
{
    #region Fields

    private readonly Dictionary<WishAttachmentId, WishAttachmentFile> _attachedFiles = [];
    private readonly Dictionary<WishImageId, ImageFiles> _files = [];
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

    public async Task<Result<Unit>> AddAsync(
        WishId wish,
        WishImage image,
        ImageFiles files,
        CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found)
        {
            return Result.Failure<Unit>(TripsErrors.WishNotFound);
        }

        var volume = WeighFiles(found.TripId);
        var added = found.Images.Add(image, volume);
        if (added.IsFailure)
        {
            return Result.Failure<Unit>(added.Error);
        }

        if (added.Value != found.Images)
        {
            if (!_files.TryAdd(image.Id, files))
            {
                return Result.Failure<Unit>(TripsErrors.IdAlreadyUsed);
            }

            Replace(found.WithExtras(found.Extras with { Images = added.Value }));
        }

        return Result.Success();
    }

    public async Task<Result<Unit>> AddAsync(
        WishId wish,
        WishAttachment attachment,
        WishAttachmentFile file,
        CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found)
        {
            return Result.Failure<Unit>(TripsErrors.WishNotFound);
        }

        var volume = WeighFiles(found.TripId);
        var added = found.Attachments.Add(attachment, volume);
        if (added.IsFailure)
        {
            return Result.Failure<Unit>(added.Error);
        }

        if (added.Value != found.Attachments)
        {
            if (!_attachedFiles.TryAdd(attachment.Id, file))
            {
                return Result.Failure<Unit>(TripsErrors.IdAlreadyUsed);
            }

            Replace(found.WithExtras(found.Extras with { Attachments = added.Value }));
        }

        return Result.Success();
    }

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

    public async Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishStanding, Result<WishQuestion>> change,
        CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found)
        {
            return Result.Failure<Unit>(TripsErrors.WishNotFound);
        }

        var changed = change(found.Standing);
        if (changed.IsFailure)
        {
            return Result.Failure<Unit>(changed.Error);
        }

        if (IsUsedElsewhere(found, changed.Value))
        {
            return Result.Failure<Unit>(TripsErrors.IdAlreadyUsed);
        }

        ReplaceQuestions(found, Others(found, changed.Value.Id).Append(changed.Value));
        return Result.Success();
    }

    public async Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishLinks, Result<WishLinks>> change,
        CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found)
        {
            return Result.Failure<Unit>(TripsErrors.WishNotFound);
        }

        var changed = change(found.Links);
        if (changed.IsFailure)
        {
            return Result.Failure<Unit>(changed.Error);
        }

        var used = _wishes.Where(other => other.Id != wish).SelectMany(other => other.Links.All).Select(link => link.Id);
        if (changed.Value.All.Select(link => link.Id).Intersect(used).Any())
        {
            return Result.Failure<Unit>(TripsErrors.IdAlreadyUsed);
        }

        Replace(found.WithExtras(found.Extras with { Links = changed.Value }));
        return Result.Success();
    }

    public async Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishImages, Result<WishImages>> change,
        CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found)
        {
            return Result.Failure<Unit>(TripsErrors.WishNotFound);
        }

        var changed = change(found.Images);
        if (changed.IsFailure)
        {
            return Result.Failure<Unit>(changed.Error);
        }

        Replace(found.WithExtras(found.Extras with { Images = changed.Value }));
        ForgetGoneFiles();
        return Result.Success();
    }

    public async Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishAttachments, Result<WishAttachments>> change,
        CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found)
        {
            return Result.Failure<Unit>(TripsErrors.WishNotFound);
        }

        var changed = change(found.Attachments);
        if (changed.IsFailure)
        {
            return Result.Failure<Unit>(changed.Error);
        }

        Replace(found.WithExtras(found.Extras with { Attachments = changed.Value }));
        ForgetGoneFiles();
        return Result.Success();
    }

    public async Task<Result<Unit>> ChangeStatusAsync(
        WishId wish,
        Func<Wish, int, Result<WishStatus>> decide,
        CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found)
        {
            return Result.Failure<Unit>(TripsErrors.WishNotFound);
        }

        var decided = decide(found, trips.Find(found.TripId)!.AgreementThreshold);
        if (decided.IsFailure)
        {
            return Result.Failure<Unit>(decided.Error);
        }

        Replace(With(found, new WishStanding(decided.Value, found.Standing.Opinions, found.Standing.Questions)));
        return Result.Success();
    }

    public async Task<Result<Unit>> DeleteAsync(
        WishId wish,
        WishQuestionId question,
        Func<WishStanding, Result<Unit>> check,
        CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found)
        {
            return Result.Failure<Unit>(TripsErrors.WishNotFound);
        }

        var allowed = check(found.Standing);
        if (allowed.IsSuccess)
        {
            ReplaceQuestions(found, Others(found, question));
        }

        return allowed;
    }

    public Task DeleteAsync(WishId id, CancellationToken cancellationToken)
    {
        if (Find(id) is { } wish)
        {
            _wishes.Remove(wish);
            DetachAllFrom(id);
            ForgetGoneFiles();
        }

        return Task.CompletedTask;
    }

    public void DeleteTrip(TripId trip)
    {
        _wishes.RemoveAll(wish => wish.TripId == trip);
        ForgetGoneFiles();
    }

    public Task<Result<Unit>> ChangeNoteAsync(
        WishId wish,
        FormattedText? text,
        int readVersion,
        CancellationToken cancellationToken) =>
        ChangeExtrasAsync(
            wish,
            found =>
            {
                var changed = found.Note.Change(text, readVersion);
                return changed.IsFailure
                    ? Result.Failure<WishExtras>(changed.Error)
                    : Result.Success(found.Extras with { Note = changed.Value });
            });

    public Task<Result<Unit>> ChangePositionAsync(
        WishId wish,
        GeoPoint? position,
        ReadValue<GeoPoint?>? read,
        CancellationToken cancellationToken) =>
        ChangeExtrasAsync(
            wish,
            found => found.ChangePosition(position, read));

    public Task<Result<Unit>> ChangeTimingAsync(
        WishId wish,
        WishTiming timing,
        WishTiming? read,
        CancellationToken cancellationToken) =>
        ChangeExtrasAsync(
            wish,
            found => found.ChangeTiming(timing, read));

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

    public Task<IReadOnlyDictionary<TripId, int>> CountAwaitingOpinionAsync(
        IReadOnlyCollection<TripId> trips,
        UserId member,
        CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyDictionary<TripId, int>>(_wishes
            .Where(wish => trips.Contains(wish.TripId)
                && WishBoard.AwaitingOpinions.Contains(wish.Standing.Status)
                && wish.Standing.OpinionOf(member) is null)
            .GroupBy(wish => wish.TripId)
            .ToDictionary(ofTrip => ofTrip.Key, ofTrip => ofTrip.Count()));

    public async Task<bool> GiveOpinionAsync(WishId wish, WishOpinion opinion, CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found || !WishBoard.Allows(_wishes.Where(other => other.TripId == found.TripId), found, opinion))
        {
            return false;
        }

        var others = found.Standing.Opinions.Where(other => other.MemberId != opinion.MemberId);
        Replace(With(found, new WishStanding(found.Standing.Status, others.Append(opinion), found.Standing.Questions)));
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

    public Task<ReadOnlyMemory<byte>?> ReadAsync(
        WishId wish,
        WishImageId image,
        ImageSize size,
        CancellationToken cancellationToken) =>
        Task.FromResult(
            Find(wish)?.Images.All.Any(other => other.Id == image) == true && _files.TryGetValue(image, out var files)
                ? (size == ImageSize.Thumbnail ? files.Thumbnail : files.Full).Content
                : (ReadOnlyMemory<byte>?)null);

    public Task<ReadOnlyMemory<byte>?> ReadAsync(
        WishId wish,
        WishAttachmentId attachment,
        CancellationToken cancellationToken) =>
        Task.FromResult(
            Find(wish)?.Attachments.Find(attachment) is not null && _attachedFiles.TryGetValue(attachment, out var file)
                ? file.Content
                : (ReadOnlyMemory<byte>?)null);

    public Task<bool> TryAddAsync(Wish wish, CancellationToken cancellationToken)
    {
        if (Find(wish.Id) is not null || trips.Find(wish.TripId) is null)
        {
            return Task.FromResult(false);
        }

        _wishes.Add(wish);
        return Task.FromResult(true);
    }

    public async Task<Result<Unit>> UpdateAsync(
        WishId id,
        WishDetails details,
        WishDetails? read,
        CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        var index = _wishes.FindIndex(wish => wish.Id == id);
        if (index < 0)
        {
            return Result.Failure<Unit>(TripsErrors.WishNotFound);
        }

        var before = _wishes[index];
        var merged = before.Details.Change(details, read);
        if (merged.IsFailure)
        {
            return Result.Failure<Unit>(merged.Error);
        }

        var after = before.WithDetails(merged.Value);
        _wishes[index] = after;
        if (after.DestinationId is not null && !after.CanBeAttached)
        {
            PutLast(after, destination: null);
        }

        if (!after.CanHoldWishes)
        {
            DetachAllFrom(id);
        }

        return Result.Success();
    }

    /// <summary>What the files of a trip weigh, its pictures included.</summary>
    public TripFileVolume WeighFiles(TripId trip) =>
        TripFileVolume.Of(_wishes.Where(wish => wish.TripId == trip), trips.PicturesOf(trip));

    public async Task<bool> WithdrawOpinionAsync(WishId wish, UserId member, CancellationToken cancellationToken)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found)
        {
            return false;
        }

        var others = found.Standing.Opinions.Where(opinion => opinion.MemberId != member);
        Replace(With(found, new WishStanding(found.Standing.Status, others, found.Standing.Questions)));
        return true;
    }

    #endregion Public Methods

    #region Private Methods

    private static IEnumerable<WishQuestion> Others(Wish wish, WishQuestionId question) =>
        wish.Standing.Questions.Where(other => other.Id != question);

    private static Wish With(Wish wish, WishStanding standing) => With(wish, wish.DestinationId, standing);

    private static Wish With(Wish wish, WishId? destination, WishStanding standing) =>
        Wish.Restore(
            wish.Id,
            wish.TripId,
            wish.AuthorId,
            wish.CreatedAt,
            new WishDetails(wish.Text, wish.Kind),
            destination,
            wish.Extras,
            standing);

    private async Task<Result<Unit>> ChangeExtrasAsync(
        WishId wish,
        Func<Wish, Result<WishExtras>> change)
    {
        await OtherMemberAsync();
        if (Find(wish) is not { } found)
        {
            return Result.Failure<Unit>(TripsErrors.WishNotFound);
        }

        var changed = change(found);
        if (changed.IsFailure)
        {
            return Result.Failure<Unit>(changed.Error);
        }

        Replace(found.WithExtras(changed.Value));
        return Result.Success();
    }

    private void DetachAllFrom(WishId destination)
    {
        foreach (var attached in _wishes.Where(wish => wish.DestinationId == destination).ToList())
        {
            PutLast(attached, destination: null);
        }
    }

    private void ForgetGoneFiles()
    {
        var kept = _wishes.SelectMany(wish => wish.Images.All).Select(image => image.Id).ToHashSet();
        foreach (var gone in _files.Keys.Where(id => !kept.Contains(id)).ToList())
        {
            _files.Remove(gone);
        }

        var attached = _wishes.SelectMany(wish => wish.Attachments.All).Select(attachment => attachment.Id).ToHashSet();
        foreach (var gone in _attachedFiles.Keys.Where(id => !attached.Contains(id)).ToList())
        {
            _attachedFiles.Remove(gone);
        }
    }

    private bool IsUsedElsewhere(Wish wish, WishQuestion question)
    {
        var others = _wishes.SelectMany(
            other => other.Standing.Questions.Where(asked => other.Id != wish.Id || asked.Id != question.Id)).ToList();
        return others.Exists(other => other.Id == question.Id)
            || others.SelectMany(other => other.Answers).Any(used => question.Answers.Any(answer => answer.Id == used.Id));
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

    private void ReplaceQuestions(Wish wish, IEnumerable<WishQuestion> questions) =>
        Replace(With(wish, new WishStanding(wish.Standing.Status, wish.Standing.Opinions, questions)));

    #endregion Private Methods
}
