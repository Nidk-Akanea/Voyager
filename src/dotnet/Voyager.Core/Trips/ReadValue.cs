using System.Diagnostics.CodeAnalysis;
using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>The rule of the changes that say what was read (<see cref="ReadValue{T}"/>).</summary>
public static class ReadValue
{
    /// <summary>
    /// Decides what a part of a wish becomes. The storage runs it on what the previous change left.
    /// </summary>
    /// <typeparam name="T">The type of the part.</typeparam>
    /// <param name="present">What the part is now.</param>
    /// <param name="wanted">What the member wants, already checked.</param>
    /// <param name="read">What they read; null when they did not say.</param>
    /// <param name="changedMeanwhile">The refusal when another member changed it.</param>
    /// <returns>
    /// What the member wants; what the part is now when they changed nothing; or the refusal, unless the other member
    /// wanted the same, which is also how a change sent again looks.
    /// </returns>
    /// <remarks>
    /// The value is compared, not a count of the changes: a part that came back to what it was has nothing to tell.
    /// </remarks>
    public static Result<T> Merge<T>(T present, T wanted, ReadValue<T>? read, Error changedMeanwhile)
    {
        if (!IsOutdated(present, read))
        {
            return Result.Success(wanted);
        }

        var comparer = EqualityComparer<T>.Default;
        return comparer.Equals(wanted, read.Value) || comparer.Equals(wanted, present)
            ? Result.Success(present)
            : Result.Failure<T>(changedMeanwhile);
    }

    /// <summary>Says whether another member changed a part since it was read.</summary>
    /// <typeparam name="T">The type of the part.</typeparam>
    /// <param name="present">What the part is now.</param>
    /// <param name="read">What the member read; null when they did not say.</param>
    /// <returns>True when they read something else than what is there.</returns>
    public static bool IsOutdated<T>(T present, [NotNullWhen(true)] ReadValue<T>? read) =>
        read is not null && !EqualityComparer<T>.Default.Equals(present, read.Value);
}
