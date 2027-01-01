using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The conversions between the entities of the core and the rows of the tables, written by hand (ADR-0006). The data
/// were checked when they were written: reading them back does not check them again.
/// </summary>
internal static class TripsMapping
{
    #region Public Methods

    public static Traveler ToTraveler(TravelerRow row) =>
        Traveler.Restore(
            new TravelerId(row.Id),
            new UserId(row.OwnerId),
            row.IsProfile,
            row.Name,
            row.Nickname,
            row.BirthDate is { } date ? new LocalDate(date.Year, date.Month, date.Day) : null,
            row.AvatarContent is { } content && row.AvatarFormat is { } format ? Avatar.Restore(content, format) : null,
            row.Description);

    public static DateOnly? ToDateOnly(LocalDate? date) => date is { } day ? new DateOnly(day.Year, day.Month, day.Day) : null;

    public static TravelerRow ToRow(Traveler traveler) =>
        new()
        {
            Id = traveler.Id.Value,
            OwnerId = traveler.OwnerId.Value,
            IsProfile = traveler.IsProfile,
            Name = traveler.Name,
            Nickname = traveler.Nickname,
            BirthDate = ToDateOnly(traveler.BirthDate),
            Description = traveler.Description,
            AvatarContent = traveler.Avatar?.Content.ToArray(),
            AvatarFormat = traveler.Avatar?.Format,
        };

    public static TripRow ToRow(Trip trip) =>
        new()
        {
            Id = trip.Id.Value,
            GroupId = trip.GroupId.Value,
            CreatorId = trip.CreatorId.Value,
            Name = trip.Name,
            AgreementThreshold = trip.AgreementThreshold,
            Backdrop = trip.Ambience.Backdrop,
            BackdropPictureId = trip.Ambience.Picture?.Value,
            BackdropPresence = trip.Ambience.Presence,
        };

    public static Trip ToTrip(TripRow row, IEnumerable<Guid> travelers) =>
        Trip.Restore(
            new TripId(row.Id),
            new GroupId(row.GroupId),
            new UserId(row.CreatorId),
            row.Name,
            row.AgreementThreshold,
            TripAmbience.Restore(
                row.Backdrop,
                row.BackdropPictureId is { } picture ? new TripPictureId(picture) : null,
                row.BackdropPresence),
            travelers.Select(id => new TravelerId(id)));

    public static WishAnswer ToAnswer(WishAnswerRow row) =>
        WishAnswer.Restore(
            new WishAnswerId(row.Id),
            new UserId(row.AuthorId),
            Instant.FromDateTimeOffset(row.CreatedAt),
            row.Text,
            row.IsEdited);

    public static WishQuestion ToQuestion(WishQuestionRow row) =>
        WishQuestion.Restore(
            new WishQuestionId(row.Id),
            new UserId(row.AuthorId),
            Instant.FromDateTimeOffset(row.CreatedAt),
            row.Text,
            row.IsEdited,
            row.IsOpen,
            row.Conclusion,
            row.Answers.Select(ToAnswer));

    public static WishAttachment ToAttachment(WishAttachmentRow row) =>
        WishAttachment.Restore(
            new WishAttachmentId(row.Id),
            new UserId(row.AuthorId),
            Instant.FromDateTimeOffset(row.CreatedAt),
            row.Name,
            row.ByteCount,
            row.Fingerprint);

    public static WishImage ToImage(WishImageRow row) =>
        WishImage.Restore(
            new WishImageId(row.Id),
            new UserId(row.AuthorId),
            Instant.FromDateTimeOffset(row.CreatedAt),
            row.Caption,
            row.Width,
            row.Height,
            row.ByteCount,
            row.Fingerprint);

    public static WishLink ToLink(WishLinkRow row) =>
        WishLink.Restore(
            new WishLinkId(row.Id),
            new UserId(row.AuthorId),
            Instant.FromDateTimeOffset(row.CreatedAt),
            row.Address,
            row.Name);

    public static WishOpinion ToOpinion(WishOpinionRow row) =>
        WishOpinion.Restore(new UserId(row.MemberId), row.Level, row.Comment);

    public static Wish ToWish(WishRow row) =>
        Wish.Restore(
            new WishId(row.Id),
            new TripId(row.TripId),
            new UserId(row.AuthorId),
            Instant.FromDateTimeOffset(row.CreatedAt),
            new WishDetails(row.Text, row.Kind),
            row.DestinationId is { } destination ? new WishId(destination) : null,
            new WishExtras(
                new WishNote(FormattedTextJson.Read(row.Note), row.NoteVersion),
                row is { Latitude: { } latitude, Longitude: { } longitude } ? GeoPoint.Restore(latitude, longitude) : null,
                ToTiming(row),
                new WishLinks(row.Links.Select(ToLink)),
                new WishImages(row.Images.Select(ToImage)),
                new WishAttachments(row.Attachments.Select(ToAttachment))),
            new WishStanding(row.Status, row.Opinions.Select(ToOpinion), row.Questions.Select(ToQuestion)));

    #endregion Public Methods

    #region Private Methods

    private static WishTiming ToTiming(WishRow row) =>
        new(
            row is { PeriodYear: null, PeriodSeason: null, PeriodMonth: null }
                ? null
                : new WishPeriod(row.PeriodYear, row.PeriodSeason, row.PeriodMonth),
            row.DurationKind is { } kind ? new WishDuration(kind, row.DurationDays) : null);

    #endregion Private Methods
}
