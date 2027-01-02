using System.Globalization;

using Google.Protobuf;
using Google.Protobuf.WellKnownTypes;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Trips;

using CoreAvatarFormat = Voyager.Core.Trips.AvatarFormat;
using CoreBackdrop = Voyager.Core.Trips.Backdrop;
using CoreFileVolume = Voyager.Core.Trips.TripFileVolume;
using CoreImageSize = Voyager.Core.Trips.ImageSize;
using CoreTraveler = Voyager.Core.Trips.Traveler;
using CoreTravelerDetails = Voyager.Core.Trips.TravelerDetails;
using CoreTrip = Voyager.Core.Trips.Trip;
using CoreTripPicture = Voyager.Core.Trips.TripPicture;
using CoreWish = Voyager.Core.Trips.Wish;
using CoreWishAnswer = Voyager.Core.Trips.WishAnswer;
using CoreWishAttachment = Voyager.Core.Trips.WishAttachment;
using CoreWishConcern = Voyager.Core.Trips.WishConcern;
using CoreWishConcernKind = Voyager.Core.Trips.WishConcernKind;
using CoreWishDetails = Voyager.Core.Trips.WishDetails;
using CoreWishDuration = Voyager.Core.Trips.WishDuration;
using CoreWishDurationKind = Voyager.Core.Trips.WishDurationKind;
using CoreWishImage = Voyager.Core.Trips.WishImage;
using CoreWishKind = Voyager.Core.Trips.WishKind;
using CoreWishLink = Voyager.Core.Trips.WishLink;
using CoreWishLinkText = Voyager.Core.Trips.WishLinkText;
using CoreWishOpinion = Voyager.Core.Trips.WishOpinion;
using CoreWishOpinionLevel = Voyager.Core.Trips.WishOpinionLevel;
using CoreWishPeriod = Voyager.Core.Trips.WishPeriod;
using CoreWishQuestion = Voyager.Core.Trips.WishQuestion;
using CoreWishSeason = Voyager.Core.Trips.WishSeason;
using CoreWishStatus = Voyager.Core.Trips.WishStatus;
using CoreWishTiming = Voyager.Core.Trips.WishTiming;
using WireAvatarFormat = Voyager.Contracts.Trips.V1.AvatarFormat;
using WireBackdrop = Voyager.Contracts.Trips.V1.Backdrop;
using WireDate = Google.Type.Date;
using WireFileVolume = Voyager.Contracts.Trips.V1.TripFileVolume;
using WireMemberAgreement = Voyager.Contracts.Trips.V1.MemberAgreement;
using WireTraveler = Voyager.Contracts.Trips.V1.Traveler;
using WireTravelerDetails = Voyager.Contracts.Trips.V1.TravelerDetails;
using WireTravelerSummary = Voyager.Contracts.Trips.V1.TravelerSummary;
using WireTrip = Voyager.Contracts.Trips.V1.Trip;
using WireTripAmbience = Voyager.Contracts.Trips.V1.TripAmbience;
using WireTripPicture = Voyager.Contracts.Trips.V1.TripPicture;
using WireWish = Voyager.Contracts.Trips.V1.Wish;
using WireWishAgreement = Voyager.Contracts.Trips.V1.WishAgreement;
using WireWishAnswer = Voyager.Contracts.Trips.V1.WishAnswer;
using WireWishAttachment = Voyager.Contracts.Trips.V1.WishAttachment;
using WireWishConcern = Voyager.Contracts.Trips.V1.WishConcern;
using WireWishConcernKind = Voyager.Contracts.Trips.V1.WishConcernKind;
using WireWishDetails = Voyager.Contracts.Trips.V1.WishDetails;
using WireWishDuration = Voyager.Contracts.Trips.V1.WishDuration;
using WireWishDurationKind = Voyager.Contracts.Trips.V1.WishDurationKind;
using WireWishImage = Voyager.Contracts.Trips.V1.WishImage;
using WireWishImageSize = Voyager.Contracts.Trips.V1.WishImageSize;
using WireWishKind = Voyager.Contracts.Trips.V1.WishKind;
using WireWishLink = Voyager.Contracts.Trips.V1.WishLink;
using WireWishLinkText = Voyager.Contracts.Trips.V1.WishLinkText;
using WireWishOpinion = Voyager.Contracts.Trips.V1.WishOpinion;
using WireWishOpinionLevel = Voyager.Contracts.Trips.V1.WishOpinionLevel;
using WireWishPeriod = Voyager.Contracts.Trips.V1.WishPeriod;
using WireWishQuestion = Voyager.Contracts.Trips.V1.WishQuestion;
using WireWishSeason = Voyager.Contracts.Trips.V1.WishSeason;
using WireWishStatus = Voyager.Contracts.Trips.V1.WishStatus;
using WireWishTiming = Voyager.Contracts.Trips.V1.WishTiming;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The correspondence between the messages of proto/voyager/trips/v1 and the types of the core, written by hand
/// (ADR-0006). What a request names wrongly is refused here, before the core, with the reason the app translates.
/// </summary>
internal static class TripsMessages
{
    #region Fields

    // The only way the app writes a UUID: 32 hexadecimal digits in 5 groups, with hyphens.
    private const string UUID_FORMAT = "D";

    #endregion Fields

    #region Public Methods

    /// <summary>The identifier of a traveler, a trip, a wish, a question, an answer, a link or an image to create.</summary>
    /// <param name="text">The identifier the app made.</param>
    /// <returns>The UUID; empty for an empty text, which the core refuses as required.</returns>
    /// <exception cref="Grpc.Core.RpcException">INVALID_ARGUMENT, <c>ID_MALFORMED</c>: not a UUID.</exception>
    public static Guid NewId(string text) =>
        text.Length == 0 ? Guid.Empty
        : Guid.TryParseExact(text, UUID_FORMAT, out var id) ? id
        : throw Malformed(TripsErrors.ID_FIELD);

    /// <summary>A group the request names.</summary>
    /// <param name="text">The identifier.</param>
    /// <returns>The group.</returns>
    /// <exception cref="Grpc.Core.RpcException">PERMISSION_DENIED, <c>NOT_A_MEMBER</c>: not a UUID, so no group of the caller.</exception>
    public static GroupId Group(string text) =>
        Guid.TryParseExact(text, UUID_FORMAT, out var id) ? new GroupId(id) : throw Refusal.From(TripsErrors.NotAMember);

    /// <summary>A destination the request names, to attach a wish to.</summary>
    /// <param name="text">The identifier.</param>
    /// <returns>The destination.</returns>
    /// <exception cref="Grpc.Core.RpcException">NOT_FOUND, <c>DESTINATION_NOT_FOUND</c>: not a UUID, so no destination.</exception>
    public static WishId Destination(string text) =>
        Guid.TryParseExact(text, UUID_FORMAT, out var id) ? new WishId(id) : throw Refusal.From(TripsErrors.DestinationNotFound);

    /// <summary>A wish the request names.</summary>
    /// <param name="text">The identifier.</param>
    /// <returns>The wish.</returns>
    /// <exception cref="Grpc.Core.RpcException">NOT_FOUND, <c>WISH_NOT_FOUND</c>: not a UUID, so no wish.</exception>
    public static WishId Wish(string text) =>
        Guid.TryParseExact(text, UUID_FORMAT, out var id) ? new WishId(id) : throw Refusal.From(TripsErrors.WishNotFound);

    /// <summary>A question the request names.</summary>
    /// <param name="text">The identifier.</param>
    /// <returns>The question.</returns>
    /// <exception cref="Grpc.Core.RpcException">
    /// NOT_FOUND, <c>QUESTION_NOT_FOUND</c>: not a UUID, so no question.
    /// </exception>
    public static WishQuestionId Question(string text) =>
        Guid.TryParseExact(text, UUID_FORMAT, out var id)
            ? new WishQuestionId(id)
            : throw Refusal.From(TripsErrors.QuestionNotFound);

    /// <summary>An answer the request names.</summary>
    /// <param name="text">The identifier.</param>
    /// <returns>The answer.</returns>
    /// <exception cref="Grpc.Core.RpcException">NOT_FOUND, <c>ANSWER_NOT_FOUND</c>: not a UUID, so no answer.</exception>
    public static WishAnswerId Answer(string text) =>
        Guid.TryParseExact(text, UUID_FORMAT, out var id)
            ? new WishAnswerId(id)
            : throw Refusal.From(TripsErrors.AnswerNotFound);

    /// <summary>A link the request names.</summary>
    /// <param name="text">The identifier.</param>
    /// <returns>The link.</returns>
    /// <exception cref="Grpc.Core.RpcException">NOT_FOUND, <c>LINK_NOT_FOUND</c>: not a UUID, so no link.</exception>
    public static WishLinkId Link(string text) =>
        Guid.TryParseExact(text, UUID_FORMAT, out var id) ? new WishLinkId(id) : throw Refusal.From(TripsErrors.LinkNotFound);

    /// <summary>An attached file the request names.</summary>
    /// <param name="text">The identifier.</param>
    /// <returns>The file.</returns>
    /// <exception cref="Grpc.Core.RpcException">
    /// NOT_FOUND, <c>ATTACHMENT_NOT_FOUND</c>: not a UUID, so no file.
    /// </exception>
    public static WishAttachmentId Attachment(string text) =>
        Guid.TryParseExact(text, UUID_FORMAT, out var id)
            ? new WishAttachmentId(id)
            : throw Refusal.From(TripsErrors.AttachmentNotFound);

    /// <summary>An image the request names.</summary>
    /// <param name="text">The identifier.</param>
    /// <returns>The image.</returns>
    /// <exception cref="Grpc.Core.RpcException">NOT_FOUND, <c>IMAGE_NOT_FOUND</c>: not a UUID, so no image.</exception>
    public static WishImageId Image(string text) =>
        Guid.TryParseExact(text, UUID_FORMAT, out var id) ? new WishImageId(id) : throw Refusal.From(TripsErrors.ImageNotFound);

    /// <summary>A picture of a trip the request names.</summary>
    /// <param name="text">The identifier.</param>
    /// <returns>The picture.</returns>
    /// <exception cref="Grpc.Core.RpcException">NOT_FOUND, <c>PICTURE_NOT_FOUND</c>: not a UUID, so no picture.</exception>
    public static TripPictureId Picture(string text) =>
        Guid.TryParseExact(text, UUID_FORMAT, out var id)
            ? new TripPictureId(id)
            : throw Refusal.From(TripsErrors.PictureNotFound);

    /// <summary>A traveler the request names.</summary>
    /// <param name="text">The identifier.</param>
    /// <returns>The traveler.</returns>
    /// <exception cref="Grpc.Core.RpcException">NOT_FOUND, <c>TRAVELER_NOT_FOUND</c>: not a UUID, so no traveler.</exception>
    public static TravelerId Traveler(string text) =>
        Guid.TryParseExact(text, UUID_FORMAT, out var id) ? new TravelerId(id) : throw Refusal.From(TripsErrors.TravelerNotFound);

    /// <summary>A trip the request names.</summary>
    /// <param name="text">The identifier.</param>
    /// <returns>The trip.</returns>
    /// <exception cref="Grpc.Core.RpcException">NOT_FOUND, <c>TRIP_NOT_FOUND</c>: not a UUID, so no trip.</exception>
    public static TripId Trip(string text) =>
        Guid.TryParseExact(text, UUID_FORMAT, out var id) ? new TripId(id) : throw Refusal.From(TripsErrors.TripNotFound);

    /// <summary>What the user typed about a traveler. A missing message is an empty one, whose name the core refuses.</summary>
    /// <param name="details">The message.</param>
    /// <returns>The details.</returns>
    /// <exception cref="Grpc.Core.RpcException">INVALID_ARGUMENT, <c>BIRTH_DATE_MALFORMED</c>: not a full, existing date.</exception>
    public static CoreTravelerDetails ToCore(WireTravelerDetails? details) =>
        details is null
            ? new CoreTravelerDetails(null, null, null, null)
            : new CoreTravelerDetails(details.Name, details.Nickname, ToCore(details.BirthDate), details.Description);

    /// <summary>What the member typed about a wish. A missing message is an empty one, whose text the core refuses.</summary>
    /// <param name="details">The message.</param>
    /// <returns>The details.</returns>
    /// <exception cref="Grpc.Core.RpcException">
    /// INVALID_ARGUMENT, <c>KIND_MALFORMED</c>: a type the server does not know; or <c>NOTE_MALFORMED</c>: a note, which has
    /// its own call and would otherwise be lost without a word.
    /// </exception>
    public static CoreWishDetails ToCore(WireWishDetails? details) => details switch
    {
        null => new CoreWishDetails(null, CoreWishKind.Unclassified),
        { Note.Length: > 0 } => throw Malformed(TripsErrors.NOTE_FIELD),
        _ => new CoreWishDetails(details.Text, ToCore(details.Kind)),
    };

    /// <summary>The text and the type a member read before they changed them.</summary>
    /// <param name="details">The message; null when they did not say.</param>
    /// <returns>Both; null when they did not say.</returns>
    public static CoreWishDetails? ReadDetails(WireWishDetails? details) => details is null ? null : ToCore(details);

    /// <summary>The position a member read before they changed it.</summary>
    /// <param name="hasCoordinates">Whether they said it.</param>
    /// <param name="coordinates">The coordinates; empty for no position.</param>
    /// <returns>The position; null when they did not say.</returns>
    /// <exception cref="Grpc.Core.RpcException">INVALID_ARGUMENT: coordinates that the server never gave.</exception>
    public static ReadValue<GeoPoint?>? ReadPosition(bool hasCoordinates, string coordinates) =>
        (hasCoordinates, coordinates) switch
        {
            (false, _) => null,
            (true, "") => new ReadValue<GeoPoint?>(null),
            _ => new ReadValue<GeoPoint?>(Refusal.ValueOrThrow(WishPosition.Read(coordinates))),
        };

    /// <summary>The period and the duration a member read before they changed them.</summary>
    /// <param name="timing">The message; null when they did not say.</param>
    /// <returns>Both; null when they did not say.</returns>
    public static CoreWishTiming? ReadTiming(WireWishTiming? timing) =>
        timing is null ? null : ToCore(timing.Period, timing.Duration);

    /// <summary>What a member read of a link before they corrected it.</summary>
    /// <param name="link">The message; null when they did not say.</param>
    /// <returns>The address and the name; null when they did not say.</returns>
    public static CoreWishLinkText? ReadLink(WireWishLinkText? link) =>
        link is null ? null : new CoreWishLinkText(link.Address, NullIfEmpty(link.Name));

    /// <summary>The caption a member read before they changed it.</summary>
    /// <param name="hasCaption">Whether they said it.</param>
    /// <param name="caption">The caption; empty for none.</param>
    /// <returns>The caption; null when they did not say.</returns>
    public static ReadValue<string?>? ReadCaption(bool hasCaption, string caption) =>
        hasCaption ? new ReadValue<string?>(NullIfEmpty(caption)) : null;

    /// <summary>The period and the duration a member chose.</summary>
    /// <param name="period">The period; null for none.</param>
    /// <param name="duration">The duration; null for none.</param>
    /// <returns>Both, for the core to check.</returns>
    /// <exception cref="Grpc.Core.RpcException">INVALID_ARGUMENT, <c>PERIOD_MALFORMED</c> or <c>DURATION_MALFORMED</c>: a
    /// season or a kind of duration the server does not know.</exception>
    public static CoreWishTiming ToCore(WireWishPeriod? period, WireWishDuration? duration) => new(
        period is null
            ? null
            : new CoreWishPeriod(
                period.HasYear ? period.Year : null,
                period.HasSeason ? ToCore(period.Season) : null,
                period.HasMonth ? period.Month : null),
        duration is null
            ? null
            : new CoreWishDuration(ToCore(duration.Kind), duration.HasDays ? duration.Days : null));

    /// <summary>The status a member asks for.</summary>
    /// <param name="status">The status of the request.</param>
    /// <returns>The status.</returns>
    /// <exception cref="Grpc.Core.RpcException">INVALID_ARGUMENT, <c>STATUS_MALFORMED</c>: none, or one the server does
    /// not know.</exception>
    public static CoreWishStatus ToCore(WireWishStatus status) => status switch
    {
        WireWishStatus.New => CoreWishStatus.New,
        WireWishStatus.ToWorkOn => CoreWishStatus.ToWorkOn,
        WireWishStatus.Selected => CoreWishStatus.Selected,
        WireWishStatus.Rejected => CoreWishStatus.Rejected,
        _ => throw Malformed(TripsErrors.STATUS_FIELD),
    };

    /// <summary>What a member says they think of a wish.</summary>
    /// <param name="level">The opinion of the request.</param>
    /// <returns>What they think.</returns>
    /// <exception cref="Grpc.Core.RpcException">INVALID_ARGUMENT, <c>OPINION_MALFORMED</c>: none, or one the server does
    /// not know.</exception>
    public static CoreWishOpinionLevel ToCore(WireWishOpinionLevel level) => level switch
    {
        WireWishOpinionLevel.NotForMe => CoreWishOpinionLevel.NotForMe,
        WireWishOpinionLevel.YesBut => CoreWishOpinionLevel.YesBut,
        WireWishOpinionLevel.FineByMe => CoreWishOpinionLevel.FineByMe,
        WireWishOpinionLevel.LoveIt => CoreWishOpinionLevel.LoveIt,
        WireWishOpinionLevel.MustHave => CoreWishOpinionLevel.MustHave,
        _ => throw Malformed(TripsErrors.OPINION_FIELD),
    };

    /// <summary>The image behind a trip a member chose.</summary>
    /// <param name="backdrop">The image of the request.</param>
    /// <returns>The image. One the server does not know, such as one of a newer app, is given as none of the collection:
    /// the core refuses it, once it knows the caller may see the trip.</returns>
    public static CoreBackdrop ToCore(WireBackdrop backdrop) => backdrop switch
    {
        WireBackdrop.Sea => CoreBackdrop.Sea,
        WireBackdrop.SeaInTheEvening => CoreBackdrop.SeaInTheEvening,
        WireBackdrop.Mountain => CoreBackdrop.Mountain,
        WireBackdrop.Countryside => CoreBackdrop.Countryside,
        WireBackdrop.Desert => CoreBackdrop.Desert,
        WireBackdrop.City => CoreBackdrop.City,
        _ => default,
    };

    /// <summary>The version of an image the app asks for.</summary>
    /// <param name="size">The version of the request.</param>
    /// <returns>The version.</returns>
    /// <exception cref="Grpc.Core.RpcException">INVALID_ARGUMENT, <c>SIZE_MALFORMED</c>: none, or one the server does
    /// not know.</exception>
    public static CoreImageSize ToCore(WireWishImageSize size) => size switch
    {
        WireWishImageSize.Full => CoreImageSize.Full,
        WireWishImageSize.Thumbnail => CoreImageSize.Thumbnail,
        _ => throw Malformed(TripsErrors.SIZE_FIELD),
    };

    /// <summary>The avatar a creation gives.</summary>
    /// <param name="hasAvatar">Whether the request carries one.</param>
    /// <param name="avatar">Its bytes.</param>
    /// <returns>The change: <see cref="AvatarChange.Keep"/> for none.</returns>
    public static AvatarChange NewAvatar(bool hasAvatar, ByteString avatar) =>
        hasAvatar ? AvatarChange.Replace(avatar.Memory) : AvatarChange.Keep;

    /// <summary>What the files of a trip weigh.</summary>
    /// <param name="volume">The weight.</param>
    /// <returns>The message.</returns>
    public static WireFileVolume ToMessage(CoreFileVolume volume) => new()
    {
        UsedBytes = volume.UsedBytes,
        MaximumBytes = CoreFileVolume.MAXIMUM_BYTES,
        IsNearlyFull = volume.IsNearlyFull,
    };

    /// <summary>A picture of a trip, without its content.</summary>
    /// <param name="picture">The picture.</param>
    /// <returns>The message.</returns>
    public static WireTripPicture ToMessage(CoreTripPicture picture) => new() { PictureId = ToText(picture.Id.Value) };

    /// <summary>A traveler, as the caller sees it, without its avatar.</summary>
    /// <param name="traveler">The traveler.</param>
    /// <param name="caller">The caller.</param>
    /// <returns>The message.</returns>
    public static WireTraveler ToMessage(CoreTraveler traveler, UserId caller) => new()
    {
        TravelerId = ToText(traveler.Id.Value),
        IsProfile = traveler.IsProfile,
        IsMine = traveler.OwnerId == caller,
        Name = traveler.Name,
        Nickname = traveler.Nickname ?? string.Empty,
        BirthDate = traveler.BirthDate is { } date ? new WireDate { Year = date.Year, Month = date.Month, Day = date.Day } : null,
        Description = traveler.Description ?? string.Empty,
        AvatarFormat = AvatarFormatOf(traveler),
    };

    /// <summary>What the home shows of a traveler: neither the birth date nor the description.</summary>
    /// <param name="traveler">The traveler.</param>
    /// <returns>The message.</returns>
    public static WireTravelerSummary ToSummary(CoreTraveler traveler) => new()
    {
        TravelerId = ToText(traveler.Id.Value),
        Name = traveler.Name,
        Nickname = traveler.Nickname ?? string.Empty,
        AvatarFormat = AvatarFormatOf(traveler),
    };

    /// <summary>A trip, as the caller sees it.</summary>
    /// <param name="trip">The trip.</param>
    /// <param name="caller">The caller.</param>
    /// <returns>The message.</returns>
    public static WireTrip ToMessage(CoreTrip trip, UserId caller)
    {
        var message = new WireTrip
        {
            TripId = ToText(trip.Id.Value),
            GroupId = ToText(trip.GroupId.Value),
            Name = trip.Name,
            CreatedByMe = trip.CreatorId == caller,
            AgreementThreshold = trip.AgreementThreshold,
            Ambience = new WireTripAmbience
            {
                Backdrop = ToMessage(trip.Ambience.Backdrop),
                PictureId = trip.Ambience.Picture is { } picture ? ToText(picture.Value) : string.Empty,
                Presence = trip.Ambience.Presence,
            },
        };

        message.TravelerIds.AddRange(trip.Travelers.Select(traveler => ToText(traveler.Value)));
        return message;
    }

    /// <summary>A wish of the board, as the caller sees it: with how far the group agrees on it.</summary>
    /// <param name="shown">The wish, the agreement and where each member stands.</param>
    /// <param name="caller">The caller.</param>
    /// <param name="displayNameOf">Gives the name of the account of a member; empty for a former member.</param>
    /// <returns>The message.</returns>
    public static WireWish ToMessage(BoardWish shown, UserId caller, Func<UserId, string> displayNameOf)
    {
        var message = ToMessage(shown.Wish, caller, displayNameOf);
        message.Agreement = new WireWishAgreement
        {
            AgreeingMembers = shown.Agreement.AgreeingMembers,
            Members = shown.Agreement.Members,
            Threshold = shown.Agreement.Threshold,
            IsReached = shown.Agreement.IsReached,
            ByMember =
            {
                shown.Members.Select(member => new WireMemberAgreement
                {
                    IsMe = member.MemberId == caller,
                    MemberName = displayNameOf(member.MemberId),
                    Agrees = member.Agrees,
                }),
            },
        };
        message.IsReadyToSelect = shown.IsReadyToSelect;
        return message;
    }

    /// <summary>A wish, as the caller sees it.</summary>
    /// <param name="wish">The wish.</param>
    /// <param name="caller">The caller.</param>
    /// <param name="displayNameOf">Gives the name of the account of a member; empty for a former member.</param>
    /// <returns>The message.</returns>
    public static WireWish ToMessage(CoreWish wish, UserId caller, Func<UserId, string> displayNameOf) => new()
    {
        WishId = ToText(wish.Id.Value),
        TripId = ToText(wish.TripId.Value),
        Text = wish.Text,
        Note = wish.Note.Text?.ToPlainText() ?? string.Empty,
        FormattedNote = wish.Note.Text is { } note ? FormattedTextMessages.ToMessage(note) : null,
        NoteVersion = wish.Note.Version,
        Kind = ToMessage(wish.Kind),
        DestinationId = wish.DestinationId is { } destination ? ToText(destination.Value) : string.Empty,
        NotedByMe = wish.AuthorId == caller,
        AuthorName = displayNameOf(wish.AuthorId),
        NotedAt = Timestamp.FromDateTimeOffset(wish.CreatedAt.ToDateTimeOffset()),
        Status = ToMessage(wish.Standing.Status),
        Opinions = { wish.Standing.Opinions.Select(opinion => ToMessage(opinion, caller, displayNameOf)) },
        Score = wish.Standing.Score,
        Questions = { wish.Standing.Questions.Select(question => ToMessage(question, caller, displayNameOf)) },
        Concerns = { wish.Standing.Concerns.Select(concern => ToMessage(concern, caller, displayNameOf)) },
        Links = { wish.Links.All.Select(link => ToMessage(link, caller, displayNameOf)) },
        Images = { wish.Images.All.Select(image => ToMessage(image, caller, displayNameOf)) },
        Attachments = { wish.Attachments.All.Select(attachment => ToMessage(attachment, caller, displayNameOf)) },
        Position = wish.Position is { } position ? GeoMessages.ToMessage(position) : null,
        Period = wish.Timing.Period is { } period ? ToMessage(period) : null,
        Duration = wish.Timing.Duration is { } duration ? ToMessage(duration) : null,
    };

    /// <summary>The type of a wish.</summary>
    /// <param name="kind">The type.</param>
    /// <returns>Its counterpart in the messages.</returns>
    public static WireWishKind ToMessage(CoreWishKind kind) => kind switch
    {
        CoreWishKind.Unclassified => WireWishKind.Unspecified,
        CoreWishKind.Theme => WireWishKind.Theme,
        CoreWishKind.Place => WireWishKind.Destination,
        CoreWishKind.Activity => WireWishKind.Activity,
        CoreWishKind.Time => WireWishKind.Time,
        CoreWishKind.Transport => WireWishKind.Transport,
        CoreWishKind.Lodging => WireWishKind.Lodging,
        _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, "A type of wish has no counterpart in the gRPC message."),
    };

    /// <summary>The status of a wish.</summary>
    /// <param name="status">The status.</param>
    /// <returns>Its counterpart in the messages.</returns>
    public static WireWishStatus ToMessage(CoreWishStatus status) => status switch
    {
        CoreWishStatus.New => WireWishStatus.New,
        CoreWishStatus.ToWorkOn => WireWishStatus.ToWorkOn,
        CoreWishStatus.Selected => WireWishStatus.Selected,
        CoreWishStatus.Rejected => WireWishStatus.Rejected,
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, "A status of wish has no counterpart in the gRPC message."),
    };

    /// <summary>What a member thinks of a wish.</summary>
    /// <param name="level">What they think.</param>
    /// <returns>Its counterpart in the messages.</returns>
    public static WireWishOpinionLevel ToMessage(CoreWishOpinionLevel level) => level switch
    {
        CoreWishOpinionLevel.NotForMe => WireWishOpinionLevel.NotForMe,
        CoreWishOpinionLevel.YesBut => WireWishOpinionLevel.YesBut,
        CoreWishOpinionLevel.FineByMe => WireWishOpinionLevel.FineByMe,
        CoreWishOpinionLevel.LoveIt => WireWishOpinionLevel.LoveIt,
        CoreWishOpinionLevel.MustHave => WireWishOpinionLevel.MustHave,
        _ => throw new ArgumentOutOfRangeException(nameof(level), level, "An opinion has no counterpart in the gRPC message."),
    };

    /// <summary>The format of an avatar.</summary>
    /// <param name="format">The format.</param>
    /// <returns>Its counterpart in the messages.</returns>
    public static WireAvatarFormat ToMessage(CoreAvatarFormat format) => format switch
    {
        CoreAvatarFormat.Png => WireAvatarFormat.Png,
        CoreAvatarFormat.Jpeg => WireAvatarFormat.Jpeg,
        CoreAvatarFormat.WebP => WireAvatarFormat.Webp,
        _ => throw new ArgumentOutOfRangeException(nameof(format), format, "An avatar format has no counterpart in the gRPC message."),
    };

    /// <summary>An identifier as the messages carry it.</summary>
    /// <param name="id">The identifier.</param>
    /// <returns>The UUID, with hyphens.</returns>
    public static string ToText(Guid id) => id.ToString(UUID_FORMAT, CultureInfo.InvariantCulture);

    #endregion Public Methods

    #region Private Methods

    private static WireBackdrop ToMessage(CoreBackdrop backdrop) => backdrop switch
    {
        CoreBackdrop.Sea => WireBackdrop.Sea,
        CoreBackdrop.SeaInTheEvening => WireBackdrop.SeaInTheEvening,
        CoreBackdrop.Mountain => WireBackdrop.Mountain,
        CoreBackdrop.Countryside => WireBackdrop.Countryside,
        CoreBackdrop.Desert => WireBackdrop.Desert,
        CoreBackdrop.City => WireBackdrop.City,
        _ => throw new ArgumentOutOfRangeException(nameof(backdrop), backdrop, "Unknown image behind a trip."),
    };

    private static WireAvatarFormat AvatarFormatOf(CoreTraveler traveler) =>
        traveler.Avatar is { } avatar ? ToMessage(avatar.Format) : WireAvatarFormat.Unspecified;

    private static Grpc.Core.RpcException Malformed(string field) => Refusal.From(TripsErrors.Invalid(field, TripsErrors.MALFORMED));

    private static WireWishOpinion ToMessage(CoreWishOpinion opinion, UserId caller, Func<UserId, string> displayNameOf) => new()
    {
        Level = ToMessage(opinion.Level),
        Comment = opinion.Comment ?? string.Empty,
        GivenByMe = opinion.MemberId == caller,
        MemberName = displayNameOf(opinion.MemberId),
    };

    private static WireWishQuestion ToMessage(CoreWishQuestion question, UserId caller, Func<UserId, string> displayNameOf) => new()
    {
        QuestionId = ToText(question.Id.Value),
        Text = question.Text,
        AskedByMe = question.AuthorId == caller,
        AuthorName = displayNameOf(question.AuthorId),
        AskedAt = Timestamp.FromDateTimeOffset(question.CreatedAt.ToDateTimeOffset()),
        IsEdited = question.IsEdited,
        IsOpen = question.IsOpen,
        Conclusion = question.Conclusion ?? string.Empty,
        Answers = { question.Answers.Select(answer => ToMessage(answer, caller, displayNameOf)) },
    };

    private static WireWishAnswer ToMessage(CoreWishAnswer answer, UserId caller, Func<UserId, string> displayNameOf) => new()
    {
        AnswerId = ToText(answer.Id.Value),
        Text = answer.Text,
        WrittenByMe = answer.AuthorId == caller,
        AuthorName = displayNameOf(answer.AuthorId),
        WrittenAt = Timestamp.FromDateTimeOffset(answer.CreatedAt.ToDateTimeOffset()),
        IsEdited = answer.IsEdited,
    };

    private static WireWishLink ToMessage(CoreWishLink link, UserId caller, Func<UserId, string> displayNameOf) => new()
    {
        LinkId = ToText(link.Id.Value),
        Address = link.Address,
        Name = link.Name ?? string.Empty,
        Site = link.Site,
        AddedByMe = link.AuthorId == caller,
        AuthorName = displayNameOf(link.AuthorId),
        AddedAt = Timestamp.FromDateTimeOffset(link.CreatedAt.ToDateTimeOffset()),
    };

    private static WireWishAttachment ToMessage(
        CoreWishAttachment attachment,
        UserId caller,
        Func<UserId, string> displayNameOf) => new()
        {
            AttachmentId = ToText(attachment.Id.Value),
            Name = attachment.Name,
            ByteCount = attachment.ByteCount,
            AddedByMe = attachment.AuthorId == caller,
            AuthorName = displayNameOf(attachment.AuthorId),
            AddedAt = Timestamp.FromDateTimeOffset(attachment.CreatedAt.ToDateTimeOffset()),
        };

    private static WireWishImage ToMessage(CoreWishImage image, UserId caller, Func<UserId, string> displayNameOf) => new()
    {
        ImageId = ToText(image.Id.Value),
        Caption = image.Caption ?? string.Empty,
        Width = image.Width,
        Height = image.Height,
        AddedByMe = image.AuthorId == caller,
        AuthorName = displayNameOf(image.AuthorId),
        AddedAt = Timestamp.FromDateTimeOffset(image.CreatedAt.ToDateTimeOffset()),
    };

    private static WireWishConcern ToMessage(CoreWishConcern concern, UserId caller, Func<UserId, string> displayNameOf) => new()
    {
        Kind = concern.Kind switch
        {
            CoreWishConcernKind.Question => WireWishConcernKind.Question,
            CoreWishConcernKind.Condition => WireWishConcernKind.Condition,
            _ => throw new ArgumentOutOfRangeException(
                nameof(concern), concern.Kind, "A kind of concern has no counterpart in the gRPC message."),
        },
        Text = concern.Text,
        RaisedByMe = concern.MemberId == caller,
        MemberName = displayNameOf(concern.MemberId),
    };

    // A newer app may send a type this server does not know: gRPC keeps its number.
    private static CoreWishKind ToCore(WireWishKind kind) => kind switch
    {
        WireWishKind.Unspecified => CoreWishKind.Unclassified,
        WireWishKind.Theme => CoreWishKind.Theme,
        WireWishKind.Destination => CoreWishKind.Place,
        WireWishKind.Activity => CoreWishKind.Activity,
        WireWishKind.Time => CoreWishKind.Time,
        WireWishKind.Transport => CoreWishKind.Transport,
        WireWishKind.Lodging => CoreWishKind.Lodging,
        _ => throw Malformed(TripsErrors.KIND_FIELD),
    };

    // Those a newer app may send too, as for the types.
    private static CoreWishSeason ToCore(WireWishSeason season) => season switch
    {
        WireWishSeason.Spring => CoreWishSeason.Spring,
        WireWishSeason.Summer => CoreWishSeason.Summer,
        WireWishSeason.Autumn => CoreWishSeason.Autumn,
        WireWishSeason.Winter => CoreWishSeason.Winter,
        _ => throw Malformed(TripsErrors.PERIOD_FIELD),
    };

    private static CoreWishDurationKind ToCore(WireWishDurationKind kind) => kind switch
    {
        WireWishDurationKind.Weekend => CoreWishDurationKind.Weekend,
        WireWishDurationKind.Midweek => CoreWishDurationKind.Midweek,
        WireWishDurationKind.Week => CoreWishDurationKind.Week,
        WireWishDurationKind.Days => CoreWishDurationKind.Days,
        _ => throw Malformed(TripsErrors.DURATION_FIELD),
    };

    // google.type.Date allows a year, a month or a day of 0 for a partial date: a date of birth is a full one.
    private static LocalDate? ToCore(WireDate? date)
    {
        if (date is null)
        {
            return null;
        }

        return date.Year is >= 1 and <= 9999
            && date.Month is >= 1 and <= 12
            && date.Day >= 1
            && date.Day <= CalendarSystem.Iso.GetDaysInMonth(date.Year, date.Month)
            ? new LocalDate(date.Year, date.Month, date.Day)
            : throw Malformed(TripsErrors.BIRTH_DATE_FIELD);
    }

    private static string? NullIfEmpty(string text) => text.Length == 0 ? null : text;

    private static WireWishPeriod ToMessage(CoreWishPeriod period)
    {
        var message = new WireWishPeriod();
        if (period.Year is { } year)
        {
            message.Year = year;
        }

        if (period.Season is { } season)
        {
            message.Season = ToMessage(season);
        }

        if (period.Month is { } month)
        {
            message.Month = month;
        }

        return message;
    }

    private static WireWishDuration ToMessage(CoreWishDuration duration)
    {
        var message = new WireWishDuration { Kind = ToMessage(duration.Kind) };
        if (duration.Days is { } days)
        {
            message.Days = days;
        }

        return message;
    }

    private static WireWishSeason ToMessage(CoreWishSeason season) => season switch
    {
        CoreWishSeason.Spring => WireWishSeason.Spring,
        CoreWishSeason.Summer => WireWishSeason.Summer,
        CoreWishSeason.Autumn => WireWishSeason.Autumn,
        CoreWishSeason.Winter => WireWishSeason.Winter,
        _ => throw new ArgumentOutOfRangeException(nameof(season), season, "A season has no counterpart in the gRPC message."),
    };

    private static WireWishDurationKind ToMessage(CoreWishDurationKind kind) => kind switch
    {
        CoreWishDurationKind.Weekend => WireWishDurationKind.Weekend,
        CoreWishDurationKind.Midweek => WireWishDurationKind.Midweek,
        CoreWishDurationKind.Week => WireWishDurationKind.Week,
        CoreWishDurationKind.Days => WireWishDurationKind.Days,
        _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, "A kind of duration has no counterpart in the gRPC message."),
    };

    #endregion Private Methods
}
