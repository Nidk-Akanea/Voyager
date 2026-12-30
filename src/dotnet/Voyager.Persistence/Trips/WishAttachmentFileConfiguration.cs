using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The table of the content of the attached files. Deleting a file deletes its content in the same change: none is left
/// alone.
/// </summary>
internal sealed class WishAttachmentFileConfiguration : IEntityTypeConfiguration<WishAttachmentFileRow>
{
    #region Public Methods

    public void Configure(EntityTypeBuilder<WishAttachmentFileRow> builder)
    {
        builder.ToTable("wish_attachment_files");
        builder.HasKey(row => row.AttachmentId);
        builder.Property(row => row.AttachmentId).HasColumnName("attachment_id").ValueGeneratedNever();
        builder.Property(row => row.Content).HasColumnName("content");

        builder.HasOne<WishAttachmentRow>()
            .WithOne()
            .HasForeignKey<WishAttachmentFileRow>(row => row.AttachmentId)
            .OnDelete(DeleteBehavior.Cascade);
    }

    #endregion Public Methods
}
