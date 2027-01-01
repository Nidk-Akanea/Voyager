using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// A wish: an idea a member notes for a trip, such as a place, an activity or a time to leave (<see cref="WishKind"/>).
/// Every member of the group of the trip sees it and changes it. The object itself is immutable: each change makes
/// another one.
/// </summary>
public sealed class Wish
{
    #region Fields

    /// <summary>The most characters of a text.</summary>
    public const int MAXIMUM_TEXT_LENGTH = 200;

    #endregion Fields

    #region Private Constructors

    private Wish(
        WishId id,
        TripId tripId,
        UserId authorId,
        Instant createdAt,
        WishDetails details,
        WishId? destinationId,
        WishExtras extras,
        WishStanding standing)
    {
        Id = id;
        TripId = tripId;
        AuthorId = authorId;
        CreatedAt = createdAt;
        Text = details.Text!;
        Kind = details.Kind;
        DestinationId = destinationId;
        Extras = extras;
        Standing = standing;
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>What is known of the files the members attached; their content is kept apart.</summary>
    public WishAttachments Attachments => Extras.Attachments;

    /// <summary>The member who noted the wish. They may have left the group since: the wish stays.</summary>
    public UserId AuthorId { get; }

    /// <summary>Whether it may be attached to a destination: any classed wish but a place.</summary>
    public bool CanBeAttached => Kind is not (WishKind.Unclassified or WishKind.Place);

    /// <summary>Whether it may have a position: a place, an activity or a lodging is somewhere.</summary>
    public bool CanHavePosition => Kind is WishKind.Place or WishKind.Activity or WishKind.Lodging;

    /// <summary>Whether it may have a period and a duration: only a time says when to leave or for how long.</summary>
    public bool CanHaveTiming => Kind == WishKind.Time;

    /// <summary>Whether wishes may be attached to it, which makes it their destination: only to a place.</summary>
    public bool CanHoldWishes => Kind == WishKind.Place;

    /// <summary>When the wish was noted.</summary>
    public Instant CreatedAt { get; }

    /// <summary>The destination the wish is attached to, a wish of the type place; null when it is in the main list.</summary>
    public WishId? DestinationId { get; }

    /// <summary>
    /// What the group added to it: its note, its position, its period and duration, its links, its images, its attached
    /// files.
    /// </summary>
    public WishExtras Extras { get; }

    /// <summary>The identifier of the wish.</summary>
    public WishId Id { get; }

    /// <summary>The type.</summary>
    public WishKind Kind { get; }

    /// <summary>What is known of the images the members added; their files are kept apart.</summary>
    public WishImages Images => Extras.Images;

    /// <summary>The links to web pages the members added.</summary>
    public WishLinks Links => Extras.Links;

    /// <summary>The note, which has no text when no one wrote one or when it was removed.</summary>
    public WishNote Note => Extras.Note;

    /// <summary>
    /// Where it is; null when the group did not say, or when it may not have one. It is its own: not the one of its
    /// destination.
    /// </summary>
    public GeoPoint? Position => Extras.Position;

    /// <summary>Where the group stands about it: its status, the opinions of the members and their questions.</summary>
    public WishStanding Standing { get; }

    /// <summary>The text and the type, as a member types them.</summary>
    public WishDetails Details => new(Text, Kind);

    /// <summary>The text.</summary>
    public string Text { get; }

    /// <summary>When and for how long; <see cref="WishTiming.None"/> when the group did not say, or when it may not have one.</summary>
    public WishTiming Timing => Extras.Timing;

    /// <summary>The trip the wish belongs to.</summary>
    public TripId TripId { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>
    /// Decides whether a member may change the position. It is the only place that says so: the storage runs it on what
    /// the previous change left.
    /// </summary>
    /// <param name="position">The new position; null to remove it, which every type allows.</param>
    /// <param name="read">The position the member read before; null when they did not say.</param>
    /// <returns>
    /// What the group added to the wish, with this position; or <see cref="TripsErrors.CannotHavePosition"/> or
    /// <see cref="TripsErrors.PositionChanged"/>.
    /// </returns>
    public Result<WishExtras> ChangePosition(GeoPoint? position, ReadValue<GeoPoint?>? read)
    {
        if (position is not null && !CanHavePosition)
        {
            return Result.Failure<WishExtras>(TripsErrors.CannotHavePosition);
        }

        var merged = ReadValue.Merge(Position, position, read, TripsErrors.PositionChanged);
        return merged.IsFailure
            ? Result.Failure<WishExtras>(merged.Error)
            : Result.Success(Extras with { Position = merged.Value });
    }

    /// <summary>Decides whether a member may change the period and the duration, as <see cref="ChangePosition"/>.</summary>
    /// <param name="timing">The new ones, already checked; <see cref="WishTiming.None"/> to remove them, which every type
    /// allows.</param>
    /// <param name="read">Those the member read before; null when they did not say.</param>
    /// <returns>
    /// What the group added to the wish, with these; or <see cref="TripsErrors.CannotHaveTiming"/>, or the refusal of
    /// <see cref="WishTiming.Change"/>.
    /// </returns>
    public Result<WishExtras> ChangeTiming(WishTiming timing, WishTiming? read)
    {
        ArgumentNullException.ThrowIfNull(timing);
        if (timing != WishTiming.None && !CanHaveTiming)
        {
            return Result.Failure<WishExtras>(TripsErrors.CannotHaveTiming);
        }

        var merged = Timing.Change(timing, read);
        return merged.IsFailure
            ? Result.Failure<WishExtras>(merged.Error)
            : Result.Success(Extras with { Timing = merged.Value });
    }

    /// <summary>
    /// Makes a wish from what a member typed. It is in the main list, attached to nothing, new, without extras nor
    /// opinions.
    /// </summary>
    /// <param name="id">The identifier, created by the caller.</param>
    /// <param name="tripId">The trip.</param>
    /// <param name="authorId">The member who notes it.</param>
    /// <param name="createdAt">When. Kept to the microsecond, as the storage does: the wish reads back the same.</param>
    /// <param name="details">What the member typed.</param>
    /// <returns>The wish, or why it is refused.</returns>
    public static Result<Wish> Create(WishId id, TripId tripId, UserId authorId, Instant createdAt, WishDetails details)
    {
        var checkedDetails = Validate(details);
        return checkedDetails.IsFailure
            ? Result.Failure<Wish>(checkedDetails.Error)
            : Result.Success(new Wish(
                id,
                tripId,
                authorId,
                StoredInstant.From(createdAt),
                checkedDetails.Value,
                destinationId: null,
                WishExtras.None,
                WishStanding.Initial));
    }

    /// <summary>
    /// Rebuilds a wish that was already checked, as the storage gives it back.
    /// </summary>
    /// <param name="id">The identifier.</param>
    /// <param name="tripId">The trip.</param>
    /// <param name="authorId">The author.</param>
    /// <param name="createdAt">When it was noted.</param>
    /// <param name="details">Its text and its type.</param>
    /// <param name="destinationId">The destination it is attached to; null for none.</param>
    /// <param name="extras">What the group added to it.</param>
    /// <param name="standing">Its status, the opinions of the members and their questions.</param>
    /// <returns>The wish.</returns>
    public static Wish Restore(
        WishId id,
        TripId tripId,
        UserId authorId,
        Instant createdAt,
        WishDetails details,
        WishId? destinationId,
        WishExtras extras,
        WishStanding standing) =>
        new(id, tripId, authorId, createdAt, details, destinationId, extras, standing);

    /// <summary>
    /// Checks what a member typed about a wish.
    /// </summary>
    /// <param name="details">What the member typed.</param>
    /// <returns>The details cleaned, or why they are refused.</returns>
    public static Result<WishDetails> Validate(WishDetails details)
    {
        ArgumentNullException.ThrowIfNull(details);
        if (!Enum.IsDefined(details.Kind))
        {
            return Result.Failure<WishDetails>(TripsErrors.Invalid(TripsErrors.KIND_FIELD, TripsErrors.MALFORMED));
        }

        var text = TextField.Validate(details.Text, TripsErrors.TEXT_FIELD, MAXIMUM_TEXT_LENGTH, required: true);
        return text.IsFailure
            ? Result.Failure<WishDetails>(text.Error)
            : Result.Success(new WishDetails(text.Value, details.Kind));
    }

    /// <summary>
    /// Decides whether the wish may take another status. It is the only place that says so: the storage runs it on what
    /// the previous change left.
    /// </summary>
    /// <param name="next">The status asked for. The one the wish already has changes nothing, and is never refused.</param>
    /// <param name="agreement">How far the group agrees on the wish.</param>
    /// <param name="confirmed">Whether the member confirmed the change, once told what speaks against it.</param>
    /// <returns>
    /// The status; or <see cref="TripsErrors.StatusChangeNotAllowed"/>, even confirmed, when it is not on the path of the
    /// wish; or, without a confirmation, <see cref="TripsErrors.SelectionNotConfirmed"/> for a wish that is not ready, and
    /// <see cref="TripsErrors.RejectionNotConfirmed"/> for one someone cannot do without or enough members agree with.
    /// </returns>
    public Result<WishStatus> DecideStatus(WishStatus next, WishAgreement agreement, bool confirmed)
    {
        ArgumentNullException.ThrowIfNull(agreement);
        if (!Standing.CanBecome(next))
        {
            return Result.Failure<WishStatus>(TripsErrors.StatusChangeNotAllowed);
        }

        if (next == Standing.Status || confirmed)
        {
            return Result.Success(next);
        }

        return next switch
        {
            WishStatus.Selected when !IsReadyToSelect(agreement) =>
                Result.Failure<WishStatus>(TripsErrors.SelectionNotConfirmed),
            WishStatus.Rejected when Standing.IsMustHave || agreement.IsReached =>
                Result.Failure<WishStatus>(TripsErrors.RejectionNotConfirmed),
            _ => Result.Success(next),
        };
    }

    /// <summary>
    /// Whether the wish is ready to be selected: the group works on it, it has a type, nothing holds the group back and
    /// enough members agree. It informs the group, which may select a wish that is not ready.
    /// </summary>
    /// <param name="agreement">How far the group agrees on the wish.</param>
    /// <returns>True when nothing is missing.</returns>
    public bool IsReadyToSelect(WishAgreement agreement)
    {
        ArgumentNullException.ThrowIfNull(agreement);
        return Standing.Status == WishStatus.ToWorkOn
            && Kind != WishKind.Unclassified
            && Standing.Concerns.Count == 0
            && agreement.IsReached;
    }

    /// <summary>Whether this wish says the same as another: what a creation sent again has.</summary>
    /// <param name="other">The other wish.</param>
    /// <returns>True when they have the same text and type.</returns>
    public bool SaysTheSameAs(Wish other) =>
        other is not null && Text == other.Text && Kind == other.Kind;

    /// <summary>
    /// Changes the text and the type. The type takes away what it does not have: the position
    /// (<see cref="CanHavePosition"/>), or the period and the duration (<see cref="CanHaveTiming"/>). The attachments, which
    /// concern other wishes, are for the storage to undo.
    /// </summary>
    /// <param name="details">The new details, already checked.</param>
    /// <returns>The wish, changed.</returns>
    public Wish WithDetails(WishDetails details)
    {
        var changed = Restore(Id, TripId, AuthorId, CreatedAt, details, DestinationId, Extras, Standing);
        return changed.WithExtras(Extras with
        {
            Position = changed.CanHavePosition ? Position : null,
            Timing = changed.CanHaveTiming ? Timing : WishTiming.None,
        });
    }

    /// <summary>Changes what the group added to the wish.</summary>
    /// <param name="extras">
    /// The new note, position, period, duration, links, images and attached files, which its type allows.
    /// </param>
    /// <returns>The wish, changed.</returns>
    public Wish WithExtras(WishExtras extras) =>
        Restore(Id, TripId, AuthorId, CreatedAt, Details, DestinationId, extras, Standing);

    #endregion Public Methods
}
