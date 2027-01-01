using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// What a member types about a wish, before it is checked.
/// </summary>
/// <param name="Text">The text: required, 1 to 200 characters.</param>
/// <param name="Kind">The type; <see cref="WishKind.Unclassified"/> until the wish is classed.</param>
/// <remarks>
/// Personal data: a wish may name a person ("the birthday of Child C"). The text of a record would write it, in a log
/// or in the message of a failed test. It writes none, and neither does the command that holds it.
/// </remarks>
public sealed record WishDetails(string? Text, WishKind Kind)
{
    #region Public Methods

    /// <summary>
    /// Decides what the text and the type become when a member changes these: each of them apart, so that a change of the
    /// one never undoes what another member did to the other.
    /// </summary>
    /// <param name="wanted">What the member typed, already checked.</param>
    /// <param name="read">What they read before; null when they did not say, and both are then replaced.</param>
    /// <returns>
    /// Both; or <see cref="TripsErrors.TextChanged"/> or <see cref="TripsErrors.KindChanged"/> when another member changed
    /// the same one meanwhile.
    /// </returns>
    public Result<WishDetails> Change(WishDetails wanted, WishDetails? read)
    {
        ArgumentNullException.ThrowIfNull(wanted);
        var text = ReadValue.Merge(
            Text, wanted.Text, read is null ? null : new(read.Text), TripsErrors.TextChanged);
        if (text.IsFailure)
        {
            return Result.Failure<WishDetails>(text.Error);
        }

        var kind = ReadValue.Merge(
            Kind, wanted.Kind, read is null ? null : new(read.Kind), TripsErrors.KindChanged);
        return kind.IsFailure
            ? Result.Failure<WishDetails>(kind.Error)
            : Result.Success(new WishDetails(text.Value, kind.Value));
    }

    /// <summary>The name of the type, and nothing of what it holds.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(WishDetails);

    #endregion Public Methods
}
