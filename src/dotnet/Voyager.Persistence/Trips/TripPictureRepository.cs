using Microsoft.EntityFrameworkCore;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// The pictures of the trips and their files, kept in PostgreSQL (ADR-0023). Their changes lock the trip, like those of its
/// wishes (<see cref="TripTable"/>): the rules of the core run on what is really there, the weight of the files included.
/// </summary>
/// <param name="database">The database of the request.</param>
public sealed class TripPictureRepository(VoyagerDbContext database) : ITripPictureRepository
{
    #region Fields

    private readonly TripTable _table = new(database);

    #endregion Fields

    #region Public Methods

    /// <inheritdoc />
    public async Task<Result<Unit>> AddAsync(
        TripId trip,
        TripPicture picture,
        ImageFiles files,
        CancellationToken cancellationToken)
    {
        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        if (!await _table.LockAsync(trip, cancellationToken))
        {
            return Result.Failure<Unit>(TripsErrors.TripNotFound);
        }

        var present = await ListAsync(trip, cancellationToken);
        var added = present.Add(picture, await _table.WeighFilesAsync(trip, cancellationToken));
        if (added.IsFailure)
        {
            return Result.Failure<Unit>(added.Error);
        }

        // Sent again: already there.
        if (added.Value != present)
        {
            var written = await WriteAsync(trip, picture, files, cancellationToken);
            if (written.IsFailure)
            {
                return written;
            }
        }

        await transaction.CommitAsync(cancellationToken);
        return Result.Success();
    }

    /// <inheritdoc />
    public async Task<TripPictures> ListAsync(TripId trip, CancellationToken cancellationToken)
    {
        var rows = await database.TripPictures.AsNoTracking()
            .Where(row => row.TripId == trip.Value)
            .ToListAsync(cancellationToken);
        return new TripPictures(rows.Select(row => TripPicture.Restore(
            new TripPictureId(row.Id),
            new UserId(row.AuthorId),
            Instant.FromDateTimeOffset(row.CreatedAt),
            row.ByteCount,
            row.Fingerprint)));
    }

    /// <inheritdoc />
    public async Task<ReadOnlyMemory<byte>?> ReadAsync(
        TripId trip,
        TripPictureId picture,
        ImageSize size,
        CancellationToken cancellationToken) =>
        FileBytes.ToMemory(await database.TripPictureFiles
            .Where(file => file.PictureId == picture.Value && file.Size == size)
            .Where(file => database.TripPictures.Any(row => row.Id == file.PictureId && row.TripId == trip.Value))
            .Select(file => file.Content)
            .SingleOrDefaultAsync(cancellationToken));

    /// <inheritdoc />
    public async Task<Result<Unit>> RemoveAsync(
        TripId trip,
        TripPictureId picture,
        CancellationToken cancellationToken)
    {
        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);

        // Before the picture, like every other change of the trip: two of them never wait for each other.
        await _table.LockAsync(trip, cancellationToken);

        // Its files go with it, and so does the choice of it as the image behind the trip (TripConfiguration), which
        // leaves the image of a new trip: the one the row holds under a picture (TripAmbience).
        var removed = await database.TripPictures
            .Where(row => row.TripId == trip.Value && row.Id == picture.Value)
            .ExecuteDeleteAsync(cancellationToken);
        if (removed == 0)
        {
            return Result.Failure<Unit>(TripsErrors.PictureNotFound);
        }

        await transaction.CommitAsync(cancellationToken);
        return Result.Success();
    }

    /// <inheritdoc />
    public Task<TripFileVolume> WeighFilesAsync(TripId trip, CancellationToken cancellationToken) =>
        _table.WeighFilesAsync(trip, cancellationToken);

    #endregion Public Methods

    #region Private Methods

    // An identifier that belongs to a picture of another trip adds no row: whoever has it, the database settles it, even at
    // the same time.
    private async Task<Result<Unit>> WriteAsync(
        TripId trip,
        TripPicture picture,
        ImageFiles files,
        CancellationToken cancellationToken)
    {
        var added = await database.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO trip_pictures (id, trip_id, author_id, created_at, byte_count, fingerprint)
            VALUES (
                {picture.Id.Value}, {trip.Value}, {picture.AuthorId.Value}, {picture.CreatedAt.ToDateTimeOffset()},
                {picture.ByteCount}, {picture.Fingerprint})
            ON CONFLICT (id) DO NOTHING
            """,
            cancellationToken);
        if (added == 0)
        {
            return Result.Failure<Unit>(TripsErrors.IdAlreadyUsed);
        }

        await database.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO trip_picture_files (picture_id, size, content)
            VALUES
                ({picture.Id.Value}, {(int)ImageSize.Full}, {FileBytes.ToArray(files.Full.Content)}),
                ({picture.Id.Value}, {(int)ImageSize.Thumbnail}, {FileBytes.ToArray(files.Thumbnail.Content)})
            """,
            cancellationToken);
        return Result.Success();
    }

    #endregion Private Methods
}
