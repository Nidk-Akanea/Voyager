using Microsoft.EntityFrameworkCore;

using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The images of the wishes and their files, kept in PostgreSQL (ADR-0023). Their changes wait for those of the other
/// repositories of the wishes on the same trip (<see cref="WishTable"/>): the rules of the core run on what is really
/// there, the weight of the files of the trip included.
/// </summary>
/// <param name="database">The database of the request.</param>
public sealed class WishImageRepository(VoyagerDbContext database) : IWishImageRepository
{
    #region Fields

    private readonly WishTable _table = new(database);

    #endregion Fields

    #region Public Methods

    /// <inheritdoc />
    public Task<Result<Unit>> AddAsync(
        WishId wish,
        WishImage image,
        WishImageFiles files,
        CancellationToken cancellationToken) =>
        _table.ChangeAsync(
            wish,
            async found =>
            {
                var added = found.Images.Add(image, await _table.WeighFilesAsync(found.TripId, cancellationToken));
                if (added.IsFailure)
                {
                    return Result.Failure<Unit>(added.Error);
                }

                // Sent again: already there.
                return added.Value == found.Images
                    ? Result.Success()
                    : await WriteAsync(wish, image, files, cancellationToken);
            },
            cancellationToken);

    /// <inheritdoc />
    public Task<Result<Unit>> ChangeAsync(
        WishId wish,
        Func<WishImages, Result<WishImages>> change,
        CancellationToken cancellationToken) =>
        _table.ChangeAsync(
            wish,
            async found =>
            {
                var changed = change(found.Images);
                if (changed.IsFailure)
                {
                    return Result.Failure<Unit>(changed.Error);
                }

                var kept = changed.Value.All.Select(image => image.Id.Value).ToList();
                await database.WishImages
                    .Where(row => row.WishId == wish.Value && !kept.Contains(row.Id))
                    .ExecuteDeleteAsync(cancellationToken);
                foreach (var image in changed.Value.All.Except(found.Images.All))
                {
                    await database.WishImages
                        .Where(row => row.WishId == wish.Value && row.Id == image.Id.Value)
                        .ExecuteUpdateAsync(
                            changes => changes.SetProperty(row => row.Caption, image.Caption), cancellationToken);
                }

                return Result.Success();
            },
            cancellationToken);

    /// <inheritdoc />
    public async Task<ReadOnlyMemory<byte>?> ReadAsync(
        WishId wish,
        WishImageId image,
        WishImageSize size,
        CancellationToken cancellationToken) =>
        FileBytes.ToMemory(await database.WishImageFiles
            .Where(file => file.ImageId == image.Value && file.Size == size)
            .Where(file => database.WishImages.Any(row => row.Id == file.ImageId && row.WishId == wish.Value))
            .Select(file => file.Content)
            .SingleOrDefaultAsync(cancellationToken));

    #endregion Public Methods

    #region Private Methods

    // An identifier that belongs to an image of another wish adds no row: whoever has it, the database settles it, even
    // at the same time.
    private async Task<Result<Unit>> WriteAsync(
        WishId wish,
        WishImage image,
        WishImageFiles files,
        CancellationToken cancellationToken)
    {
        var added = await database.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO wish_images
                (id, wish_id, author_id, created_at, caption, width, height, byte_count, fingerprint)
            VALUES (
                {image.Id.Value}, {wish.Value}, {image.AuthorId.Value}, {image.CreatedAt.ToDateTimeOffset()},
                {image.Caption}, {image.Width}, {image.Height}, {image.ByteCount}, {image.Fingerprint})
            ON CONFLICT (id) DO NOTHING
            """,
            cancellationToken);
        if (added == 0)
        {
            return Result.Failure<Unit>(TripsErrors.IdAlreadyUsed);
        }

        await database.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO wish_image_files (image_id, size, content)
            VALUES
                ({image.Id.Value}, {(int)WishImageSize.Full}, {FileBytes.ToArray(files.Full.Content)}),
                ({image.Id.Value}, {(int)WishImageSize.Thumbnail}, {FileBytes.ToArray(files.Thumbnail.Content)})
            """,
            cancellationToken);
        return Result.Success();
    }

    #endregion Private Methods
}
