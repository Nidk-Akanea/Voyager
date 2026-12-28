using Microsoft.EntityFrameworkCore;

using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The links of the wishes, kept in PostgreSQL. Their changes wait for those of the other repositories of the wishes on the
/// same trip (<see cref="WishTable"/>): the rules of the core run on what is really there.
/// </summary>
/// <param name="database">The database of the request.</param>
public sealed class WishLinkRepository(VoyagerDbContext database) : IWishLinkRepository
{
    #region Fields

    private readonly WishTable _table = new(database);

    #endregion Fields

    #region Public Methods

    /// <inheritdoc />
    public async Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishLinks, Result<WishLinks>> change,
        CancellationToken cancellationToken)
    {
        // Stays so when the wish is gone: the change below then never runs.
        var outcome = Result.Failure<Unit>(TripsErrors.WishNotFound);
        await _table.ChangeAsync(
            wish,
            async found =>
            {
                var changed = change(found.Links);
                outcome = changed.IsFailure
                    ? Result.Failure<Unit>(changed.Error)
                    : await WriteAsync(found, changed.Value, cancellationToken);
                return outcome.IsSuccess;
            },
            cancellationToken);
        return outcome;
    }

    #endregion Public Methods

    #region Private Methods

    // Writes what differs from what is there. Plain SQL, since EF Core has no upsert. An identifier that belongs to
    // another wish changes no row: whoever has it, the database settles it, even at the same time.
    private async Task<Result<Unit>> WriteAsync(Wish wish, WishLinks links, CancellationToken cancellationToken)
    {
        var removed = wish.Links.All.Select(link => link.Id.Value).Except(links.All.Select(link => link.Id.Value)).ToList();
        if (removed.Count > 0)
        {
            await database.WishLinks
                .Where(row => row.WishId == wish.Id.Value && removed.Contains(row.Id))
                .ExecuteDeleteAsync(cancellationToken);
        }

        foreach (var link in links.All.Except(wish.Links.All))
        {
            var written = await database.Database.ExecuteSqlAsync(
                $"""
                INSERT INTO wish_links (id, wish_id, author_id, created_at, address, name)
                VALUES (
                    {link.Id.Value}, {wish.Id.Value}, {link.AuthorId.Value}, {link.CreatedAt.ToDateTimeOffset()},
                    {link.Address}, {link.Name})
                ON CONFLICT (id) DO UPDATE
                    SET address = EXCLUDED.address, name = EXCLUDED.name
                    WHERE wish_links.wish_id = EXCLUDED.wish_id
                """,
                cancellationToken);
            if (written == 0)
            {
                return Result.Failure<Unit>(TripsErrors.IdAlreadyUsed);
            }
        }

        return Result.Success();
    }

    #endregion Private Methods
}
