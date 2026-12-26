using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The table of the answers to the questions asked on the wishes. Deleting a question deletes its answers in the same
/// change. The author is a plain identifier, not a link, like the author of a wish.
/// </summary>
internal sealed class WishAnswerConfiguration : IEntityTypeConfiguration<WishAnswerRow>
{
    #region Public Methods

    public void Configure(EntityTypeBuilder<WishAnswerRow> builder)
    {
        builder.ToTable("wish_answers");
        builder.HasKey(row => row.Id);
        builder.Property(row => row.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(row => row.QuestionId).HasColumnName("question_id");
        builder.Property(row => row.AuthorId).HasColumnName("author_id");
        builder.Property(row => row.CreatedAt).HasColumnName("created_at");
        builder.Property(row => row.Text).HasColumnName("text");
        builder.Property(row => row.IsEdited).HasColumnName("is_edited");

        builder.HasOne<WishQuestionRow>()
            .WithMany(question => question.Answers)
            .HasForeignKey(row => row.QuestionId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(row => row.QuestionId).HasDatabaseName("ix_wish_answers_question_id");
    }

    #endregion Public Methods
}
