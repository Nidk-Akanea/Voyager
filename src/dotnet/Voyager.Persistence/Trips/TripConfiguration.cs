using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The table of the trips. The group and the creator are plain identifiers, not links: the groups and the accounts have
/// their own tables later, and a creator who left stays the creator (ADR-0019).
/// </summary>
internal sealed class TripConfiguration : IEntityTypeConfiguration<TripRow>
{
    #region Public Methods

    public void Configure(EntityTypeBuilder<TripRow> builder)
    {
        builder.ToTable("trips");
        builder.HasKey(row => row.Id);
        builder.Property(row => row.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(row => row.GroupId).HasColumnName("group_id");
        builder.Property(row => row.CreatorId).HasColumnName("creator_id");
        builder.Property(row => row.Name).HasColumnName("name");
        builder.Property(row => row.AgreementThreshold)
            .HasColumnName("agreement_threshold")
            .HasDefaultValue(Trip.DEFAULT_AGREEMENT_THRESHOLD);
        builder.Property(row => row.Backdrop)
            .HasColumnName("backdrop")
            .HasDefaultValue(TripAmbience.Default.Backdrop);

        // Zero is a presence as any other, not a missing one the default would replace.
        builder.Property(row => row.BackdropPresence)
            .HasColumnName("backdrop_presence")
            .HasDefaultValue(TripAmbience.DEFAULT_PRESENCE)
            .HasSentinel(-1);
        builder.Property(row => row.BackdropPictureId).HasColumnName("backdrop_picture_id");
        builder.Property(row => row.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("clock_timestamp()").ValueGeneratedOnAdd();

        // Removing the picture behind the trip leaves its image of the collection (TripAmbience).
        builder.HasOne<TripPictureRow>()
            .WithMany()
            .HasForeignKey(row => row.BackdropPictureId)
            .OnDelete(DeleteBehavior.SetNull);
        builder.HasIndex(row => row.BackdropPictureId).HasDatabaseName("ix_trips_backdrop_picture_id");

        // The trips of a group, in the order they were created.
        builder.HasIndex(row => new { row.GroupId, row.CreatedAt }).HasDatabaseName("ix_trips_group_id_created_at");
    }

    #endregion Public Methods
}
