using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The table of the pictures of the trips. Deleting a trip deletes its pictures in the same change. The author is a plain
/// identifier, not a link, like the creator of a trip.
/// </summary>
internal sealed class TripPictureConfiguration : IEntityTypeConfiguration<TripPictureRow>
{
    #region Public Methods

    public void Configure(EntityTypeBuilder<TripPictureRow> builder)
    {
        builder.ToTable("trip_pictures");
        builder.HasKey(row => row.Id);
        builder.Property(row => row.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(row => row.TripId).HasColumnName("trip_id");
        builder.Property(row => row.AuthorId).HasColumnName("author_id");
        builder.Property(row => row.CreatedAt).HasColumnName("created_at");
        builder.Property(row => row.ByteCount).HasColumnName("byte_count");
        builder.Property(row => row.Fingerprint).HasColumnName("fingerprint");

        builder.HasOne<TripRow>()
            .WithMany()
            .HasForeignKey(row => row.TripId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(row => row.TripId).HasDatabaseName("ix_trip_pictures_trip_id");
    }

    #endregion Public Methods
}
