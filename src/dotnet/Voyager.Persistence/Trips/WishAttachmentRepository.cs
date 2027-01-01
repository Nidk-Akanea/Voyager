using Microsoft.EntityFrameworkCore;

using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The files attached to the wishes and their content, kept in PostgreSQL (ADR-0023). Their changes wait for those of
/// the other repositories of the wishes on the same trip (<see cref="WishTable"/>): the rules of the core run on what
/// is really there, the weight of the files of the trip included.
/// </summary>
/// <param name="database">The database of the request.</param>
public sealed class WishAttachmentRepository(VoyagerDbContext database) : IWishAttachmentRepository
{
    #region Fields

    private readonly WishTable _table = new(database);

    #endregion Fields

    #region Public Methods

    /// <inheritdoc />
    public Task<Result<Unit>> AddAsync(
        WishId wish,
        WishAttachment attachment,
        WishAttachmentFile file,
        CancellationToken cancellationToken) =>
        _table.ChangeAsync(
            wish,
            async found =>
            {
                var volume = await _table.Trips.WeighFilesAsync(found.TripId, cancellationToken);
                var added = found.Attachments.Add(attachment, volume);
                if (added.IsFailure)
                {
                    return Result.Failure<Unit>(added.Error);
                }

                // Sent again: already there.
                return added.Value == found.Attachments
                    ? Result.Success()
                    : await WriteAsync(wish, attachment, file, cancellationToken);
            },
            cancellationToken);

    /// <inheritdoc />
    public Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishAttachments, Result<WishAttachments>> change,
        CancellationToken cancellationToken) =>
        _table.ChangeAsync(
            wish,
            async found =>
            {
                var changed = change(found.Attachments);
                if (changed.IsFailure)
                {
                    return Result.Failure<Unit>(changed.Error);
                }

                var kept = changed.Value.All.Select(attachment => attachment.Id.Value).ToList();
                await database.WishAttachments
                    .Where(row => row.WishId == wish.Value && !kept.Contains(row.Id))
                    .ExecuteDeleteAsync(cancellationToken);
                foreach (var attachment in changed.Value.All.Except(found.Attachments.All))
                {
                    await database.WishAttachments
                        .Where(row => row.WishId == wish.Value && row.Id == attachment.Id.Value)
                        .ExecuteUpdateAsync(
                            changes => changes.SetProperty(row => row.Name, attachment.Name), cancellationToken);
                }

                return Result.Success();
            },
            cancellationToken);

    /// <inheritdoc />
    public async Task<ReadOnlyMemory<byte>?> ReadAsync(
        WishId wish,
        WishAttachmentId attachment,
        CancellationToken cancellationToken) =>
        FileBytes.ToMemory(await database.WishAttachmentFiles
            .Where(file => file.AttachmentId == attachment.Value)
            .Where(file => database.WishAttachments.Any(row => row.Id == file.AttachmentId && row.WishId == wish.Value))
            .Select(file => file.Content)
            .SingleOrDefaultAsync(cancellationToken));

    #endregion Public Methods

    #region Private Methods

    // An identifier that belongs to a file of another wish adds no row: whoever has it, the database settles it, even
    // at the same time.
    private async Task<Result<Unit>> WriteAsync(
        WishId wish,
        WishAttachment attachment,
        WishAttachmentFile file,
        CancellationToken cancellationToken)
    {
        var added = await database.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO wish_attachments (id, wish_id, author_id, created_at, name, byte_count, fingerprint)
            VALUES (
                {attachment.Id.Value}, {wish.Value}, {attachment.AuthorId.Value},
                {attachment.CreatedAt.ToDateTimeOffset()}, {attachment.Name}, {attachment.ByteCount},
                {attachment.Fingerprint})
            ON CONFLICT (id) DO NOTHING
            """,
            cancellationToken);
        if (added == 0)
        {
            return Result.Failure<Unit>(TripsErrors.IdAlreadyUsed);
        }

        await database.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO wish_attachment_files (attachment_id, content)
            VALUES ({attachment.Id.Value}, {FileBytes.ToArray(file.Content)})
            """,
            cancellationToken);
        return Result.Success();
    }

    #endregion Private Methods
}
