namespace Voyager.Persistence.Trips;

/// <summary>
/// An answer to a question asked on a wish. It goes when the question goes.
/// </summary>
internal sealed class WishAnswerRow
{
    public Guid AuthorId { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public Guid Id { get; set; }

    public bool IsEdited { get; set; }

    public Guid QuestionId { get; set; }

    public string Text { get; set; } = string.Empty;
}
