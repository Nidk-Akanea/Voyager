using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The table of the questions asked on the wishes. Deleting a wish, or its trip, deletes its questions in the same
/// change. The author is a plain identifier, not a link, like the author of a wish.
/// </summary>
internal sealed class WishQuestionConfiguration : IEntityTypeConfiguration<WishQuestionRow>
{
    #region Public Methods

    public void Configure(EntityTypeBuilder<WishQuestionRow> builder)
    {
        builder.ToTable("wish_questions");
        builder.HasKey(row => row.Id);
        builder.Property(row => row.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(row => row.WishId).HasColumnName("wish_id");
        builder.Property(row => row.AuthorId).HasColumnName("author_id");
        builder.Property(row => row.CreatedAt).HasColumnName("created_at");
        builder.Property(row => row.Text).HasColumnName("text");
        builder.Property(row => row.IsEdited).HasColumnName("is_edited");
        builder.Property(row => row.IsOpen).HasColumnName("is_open");
        builder.Property(row => row.Conclusion).HasColumnName("conclusion");

        builder.HasOne<WishRow>()
            .WithMany(wish => wish.Questions)
            .HasForeignKey(row => row.WishId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(row => row.WishId).HasDatabaseName("ix_wish_questions_wish_id");
    }

    #endregion Public Methods
}
