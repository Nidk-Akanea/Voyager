namespace Voyager.Persistence.Trips;

/// <summary>
/// A question asked on a wish. It goes when the wish goes.
/// </summary>
internal sealed class WishQuestionRow
{
    public List<WishAnswerRow> Answers { get; } = [];

    public Guid AuthorId { get; set; }

    public string? Conclusion { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public Guid Id { get; set; }

    public bool IsEdited { get; set; }

    public bool IsOpen { get; set; }

    public string Text { get; set; } = string.Empty;

    public Guid WishId { get; set; }
}
