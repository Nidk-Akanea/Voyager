using System.Globalization;

using Google.Protobuf;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Trips;

using CoreAvatarFormat = Voyager.Core.Trips.AvatarFormat;
using CoreTraveler = Voyager.Core.Trips.Traveler;
using CoreTravelerDetails = Voyager.Core.Trips.TravelerDetails;
using CoreTrip = Voyager.Core.Trips.Trip;
using WireAvatarFormat = Voyager.Contracts.Trips.V1.AvatarFormat;
using WireDate = Google.Type.Date;
using WireTraveler = Voyager.Contracts.Trips.V1.Traveler;
using WireTravelerDetails = Voyager.Contracts.Trips.V1.TravelerDetails;
using WireTrip = Voyager.Contracts.Trips.V1.Trip;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The correspondence between the messages of proto/voyager/trips/v1/trips.proto and the types of the core, written by
/// hand (ADR-0006). What a request names wrongly is refused here, before the core, with the reason the app translates.
/// </summary>
internal static class TripsMessages
{
    #region Fields

    // The only way the app writes a UUID: 32 hexadecimal digits in 5 groups, with hyphens.
    private const string UUID_FORMAT = "D";

    #endregion Fields

    #region Public Methods

    /// <summary>The identifier of a traveler or a trip to create.</summary>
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

    /// <summary>The avatar a creation gives.</summary>
    /// <param name="hasAvatar">Whether the request carries one.</param>
    /// <param name="avatar">Its bytes.</param>
    /// <returns>The change: <see cref="AvatarChange.Keep"/> for none.</returns>
    public static AvatarChange NewAvatar(bool hasAvatar, ByteString avatar) =>
        hasAvatar ? AvatarChange.Replace(avatar.Memory) : AvatarChange.Keep;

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
        AvatarFormat = traveler.Avatar is { } avatar ? ToMessage(avatar.Format) : WireAvatarFormat.Unspecified,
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
        };

        message.TravelerIds.AddRange(trip.Travelers.Select(traveler => ToText(traveler.Value)));
        return message;
    }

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

    #endregion Public Methods

    #region Private Methods

    private static Grpc.Core.RpcException Malformed(string field) => Refusal.From(TripsErrors.Invalid(field, TripsErrors.MALFORMED));

    private static string ToText(Guid id) => id.ToString(UUID_FORMAT, CultureInfo.InvariantCulture);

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

    #endregion Private Methods
}
