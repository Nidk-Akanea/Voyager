using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Contracts;

/// <summary>Changes the status of a wish as the core decides it, for the tests of the storage.</summary>
public static class WishBoardRepositoryExtensions
{
    /// <summary>
    /// Asks for a status in the name of a group without members, whose agreement is never reached: selecting a wish must
    /// be confirmed, and rejecting it only when someone cannot do without it.
    /// </summary>
    /// <param name="board">The storage.</param>
    /// <param name="wish">The wish.</param>
    /// <param name="status">The status asked for.</param>
    /// <param name="confirmed">Whether the member confirmed the change.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>Whether the wish has the status.</returns>
    public static async Task<bool> ChangeStatusAsync(
        this IWishBoardRepository board,
        WishId wish,
        WishStatus status,
        bool confirmed,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(board);
        var result = await board.ChangeStatusAsync(
            wish,
            (found, threshold) => found.DecideStatus(status, new WishAgreement(0, 0, threshold), confirmed),
            cancellationToken);
        return result.IsSuccess;
    }
}
