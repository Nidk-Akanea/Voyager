using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The table of the wishes. Deleting a trip deletes its wishes, in the same change. The author is a plain identifier,
/// not a link: a member who left stays the author (ADR-0019).
/// </summary>
internal sealed class WishConfiguration : IEntityTypeConfiguration<WishRow>
{
    #region Fields

    // Three before the point, for a longitude.
    private const int COORDINATE_DIGITS = 3 + GeoPoint.DECIMALS;

    #endregion Fields

    #region Public Methods

    public void Configure(EntityTypeBuilder<WishRow> builder)
    {
        // What makes a row readable: both coordinates or none, on the Earth; a month that exists, never with a season; a
        // number of days with the kind that has one, and only with it. The other limits, which may change, are left to the
        // core.
        builder.ToTable(
            "wishes",
            table =>
            {
                table.HasCheckConstraint(
                    "ck_wishes_coordinates",
                    "(latitude IS NULL) = (longitude IS NULL) AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180");
                table.HasCheckConstraint(
                    "ck_wishes_period",
                    "(period_season IS NULL OR period_month IS NULL) AND period_month BETWEEN 1 AND 12");
                table.HasCheckConstraint(
                    "ck_wishes_duration",
                    $"(duration_days IS NOT NULL) = (duration_kind IS NOT NULL AND duration_kind = {(int)WishDurationKind.Days})");
            });
        builder.HasKey(row => row.Id);
        builder.Property(row => row.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(row => row.TripId).HasColumnName("trip_id");
        builder.Property(row => row.AuthorId).HasColumnName("author_id");
        builder.Property(row => row.CreatedAt).HasColumnName("created_at");
        builder.Property(row => row.Text).HasColumnName("text");
        builder.Property(row => row.Note).HasColumnName("formatted_note").HasColumnType("jsonb");
        builder.Property(row => row.NoteVersion).HasColumnName("note_version");
        builder.Property(row => row.Kind).HasColumnName("kind");
        builder.Property(row => row.Status).HasColumnName("status");
        builder.Property(row => row.DestinationId).HasColumnName("destination_id");
        builder.Property(row => row.Position).HasColumnName("position");
        builder.Property(row => row.Latitude).HasColumnName("latitude").HasPrecision(COORDINATE_DIGITS, GeoPoint.DECIMALS);
        builder.Property(row => row.Longitude).HasColumnName("longitude").HasPrecision(COORDINATE_DIGITS, GeoPoint.DECIMALS);
        builder.Property(row => row.PeriodYear).HasColumnName("period_year");
        builder.Property(row => row.PeriodSeason).HasColumnName("period_season");
        builder.Property(row => row.PeriodMonth).HasColumnName("period_month");
        builder.Property(row => row.DurationKind).HasColumnName("duration_kind");
        builder.Property(row => row.DurationDays).HasColumnName("duration_days");

        builder.HasOne<TripRow>().WithMany().HasForeignKey(row => row.TripId).OnDelete(DeleteBehavior.Cascade);

        // No action: the repository detaches the wishes of a destination before it deletes it, and the database refuses a
        // deletion that forgot to. Deleting a trip takes the destination and its wishes together, which is allowed.
        builder.HasOne<WishRow>().WithMany().HasForeignKey(row => row.DestinationId).OnDelete(DeleteBehavior.NoAction);

        // Each list in its order. Not unique: PostgreSQL checks a unique index row by row, so making room in a list would
        // fail halfway. The lock of the trip (WishTable) is what keeps two wishes from taking the same place.
        builder.HasIndex(row => new { row.TripId, row.DestinationId, row.Position }).HasDatabaseName("ix_wishes_trip_id_destination_id_position");
        builder.HasIndex(row => row.DestinationId).HasDatabaseName("ix_wishes_destination_id");
    }

    #endregion Public Methods
}
