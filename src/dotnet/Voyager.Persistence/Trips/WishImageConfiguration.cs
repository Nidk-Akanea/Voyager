using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The table of the images of the wishes. Deleting a wish, or its trip, deletes its images in the same change. The author is
/// a plain identifier, not a link, like the author of a wish.
/// </summary>
internal sealed class WishImageConfiguration : IEntityTypeConfiguration<WishImageRow>
{
    #region Public Methods

    public void Configure(EntityTypeBuilder<WishImageRow> builder)
    {
        builder.ToTable("wish_images");
        builder.HasKey(row => row.Id);
        builder.Property(row => row.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(row => row.WishId).HasColumnName("wish_id");
        builder.Property(row => row.AuthorId).HasColumnName("author_id");
        builder.Property(row => row.CreatedAt).HasColumnName("created_at");
        builder.Property(row => row.Caption).HasColumnName("caption");
        builder.Property(row => row.Width).HasColumnName("width");
        builder.Property(row => row.Height).HasColumnName("height");
        builder.Property(row => row.ByteCount).HasColumnName("byte_count");
        builder.Property(row => row.Fingerprint).HasColumnName("fingerprint");

        builder.HasOne<WishRow>()
            .WithMany(wish => wish.Images)
            .HasForeignKey(row => row.WishId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(row => row.WishId).HasDatabaseName("ix_wish_images_wish_id");
    }

    #endregion Public Methods
}
