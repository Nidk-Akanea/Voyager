using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The table of the opinions of the members on the wishes: one at most for each member and wish, by its key. Deleting a
/// wish, or its trip, deletes its opinions in the same change. The member is a plain identifier, not a link, like the
/// author of a wish.
/// </summary>
internal sealed class WishOpinionConfiguration : IEntityTypeConfiguration<WishOpinionRow>
{
    #region Public Methods

    public void Configure(EntityTypeBuilder<WishOpinionRow> builder)
    {
        builder.ToTable("wish_opinions");
        builder.HasKey(row => new { row.WishId, row.MemberId });
        builder.Property(row => row.WishId).HasColumnName("wish_id");
        builder.Property(row => row.MemberId).HasColumnName("member_id");
        builder.Property(row => row.Level).HasColumnName("level");
        builder.Property(row => row.Comment).HasColumnName("comment");

        builder.HasOne<WishRow>().WithMany(wish => wish.Opinions).HasForeignKey(row => row.WishId).OnDelete(DeleteBehavior.Cascade);
    }

    #endregion Public Methods
}
