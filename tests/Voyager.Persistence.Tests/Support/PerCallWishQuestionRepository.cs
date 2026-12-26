using Voyager.Core.Shared;
using Voyager.Core.Trips;
using Voyager.Persistence.Trips;

namespace Voyager.Persistence.Tests.Support;

/// <summary>A repository of the questions that takes a new context for each call, like each request of the server.</summary>
internal sealed class PerCallWishQuestionRepository(TestDatabase database) : IWishQuestionRepository
{
    public async Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishStanding, Result<WishQuestion>> change,
        CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new WishQuestionRepository(context).ChangeAsync(wish, change, cancellationToken);
    }

    public async Task<Result<Unit>> DeleteAsync(
        WishId wish,
        WishQuestionId question,
        Func<WishStanding, Result<Unit>> check,
        CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new WishQuestionRepository(context).DeleteAsync(wish, question, check, cancellationToken);
    }
}
