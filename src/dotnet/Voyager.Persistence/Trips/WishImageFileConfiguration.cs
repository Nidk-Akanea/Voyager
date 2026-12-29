using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The table of the files of the images. Deleting an image deletes its files in the same change: no file is left alone.
/// </summary>
internal sealed class WishImageFileConfiguration : IEntityTypeConfiguration<WishImageFileRow>
{
    #region Public Methods

    public void Configure(EntityTypeBuilder<WishImageFileRow> builder)
    {
        builder.ToTable("wish_image_files");
        builder.HasKey(row => new { row.ImageId, row.Size });
        builder.Property(row => row.ImageId).HasColumnName("image_id");
        builder.Property(row => row.Size).HasColumnName("size");
        builder.Property(row => row.Content).HasColumnName("content");

        builder.HasOne<WishImageRow>()
            .WithMany()
            .HasForeignKey(row => row.ImageId)
            .OnDelete(DeleteBehavior.Cascade);
    }

    #endregion Public Methods
}
