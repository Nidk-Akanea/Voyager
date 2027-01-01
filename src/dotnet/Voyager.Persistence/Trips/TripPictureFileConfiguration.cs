using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The table of the files of the pictures. Deleting a picture deletes its files in the same change: no file is left alone.
/// </summary>
internal sealed class TripPictureFileConfiguration : IEntityTypeConfiguration<TripPictureFileRow>
{
    #region Public Methods

    public void Configure(EntityTypeBuilder<TripPictureFileRow> builder)
    {
        builder.ToTable("trip_picture_files");
        builder.HasKey(row => new { row.PictureId, row.Size });
        builder.Property(row => row.PictureId).HasColumnName("picture_id");
        builder.Property(row => row.Size).HasColumnName("size");
        builder.Property(row => row.Content).HasColumnName("content");

        builder.HasOne<TripPictureRow>()
            .WithMany()
            .HasForeignKey(row => row.PictureId)
            .OnDelete(DeleteBehavior.Cascade);
    }

    #endregion Public Methods
}
