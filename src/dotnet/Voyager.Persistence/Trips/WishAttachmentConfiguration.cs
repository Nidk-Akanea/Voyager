using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The table of the files attached to the wishes. Deleting a wish, or its trip, deletes its files in the same change.
/// The author is a plain identifier, not a link, like the author of a wish.
/// </summary>
internal sealed class WishAttachmentConfiguration : IEntityTypeConfiguration<WishAttachmentRow>
{
    #region Public Methods

    public void Configure(EntityTypeBuilder<WishAttachmentRow> builder)
    {
        builder.ToTable("wish_attachments");
        builder.HasKey(row => row.Id);
        builder.Property(row => row.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(row => row.WishId).HasColumnName("wish_id");
        builder.Property(row => row.AuthorId).HasColumnName("author_id");
        builder.Property(row => row.CreatedAt).HasColumnName("created_at");
        builder.Property(row => row.Name).HasColumnName("name");
        builder.Property(row => row.ByteCount).HasColumnName("byte_count");
        builder.Property(row => row.Fingerprint).HasColumnName("fingerprint");

        builder.HasOne<WishRow>()
            .WithMany(wish => wish.Attachments)
            .HasForeignKey(row => row.WishId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(row => row.WishId).HasDatabaseName("ix_wish_attachments_wish_id");
    }

    #endregion Public Methods
}
