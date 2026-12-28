using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The table of the links of the wishes. Deleting a wish, or its trip, deletes its links in the same change. The author is
/// a plain identifier, not a link, like the author of a wish.
/// </summary>
internal sealed class WishLinkConfiguration : IEntityTypeConfiguration<WishLinkRow>
{
    #region Public Methods

    public void Configure(EntityTypeBuilder<WishLinkRow> builder)
    {
        builder.ToTable("wish_links");
        builder.HasKey(row => row.Id);
        builder.Property(row => row.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(row => row.WishId).HasColumnName("wish_id");
        builder.Property(row => row.AuthorId).HasColumnName("author_id");
        builder.Property(row => row.CreatedAt).HasColumnName("created_at");
        builder.Property(row => row.Address).HasColumnName("address");
        builder.Property(row => row.Name).HasColumnName("name");

        builder.HasOne<WishRow>()
            .WithMany(wish => wish.Links)
            .HasForeignKey(row => row.WishId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(row => row.WishId).HasDatabaseName("ix_wish_links_wish_id");
    }

    #endregion Public Methods
}
