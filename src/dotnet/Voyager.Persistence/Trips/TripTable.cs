using Microsoft.EntityFrameworkCore;

using Voyager.Core.Trips;

namespace Voyager.Persistence.Trips;

/// <summary>
/// What the repositories that change a trip, its pictures or its wishes share: the lock that makes their changes wait for
/// each other, and the weight of the files of the trip.
/// </summary>
/// <param name="database">The database of the request.</param>
internal sealed class TripTable(VoyagerDbContext database)
{
    #region Public Methods

    /// <summary>
    /// Locks a trip until the end of the transaction. NO KEY UPDATE rather than UPDATE: it stops the other changes of its
    /// wishes and of its pictures and the deletion of the trip, but not the additions of travelers, whose foreign key only
    /// needs the trip to stay.
    /// </summary>
    /// <param name="trip">The trip.</param>
    /// <param name="cancellationToken">Stops the wait.</param>
    /// <returns>True once the trip is locked; false when it is gone.</returns>
    public async Task<bool> LockAsync(TripId trip, CancellationToken cancellationToken)
    {
        var locked = await database.Trips
            .FromSql($"SELECT * FROM trips WHERE id = {trip.Value} FOR NO KEY UPDATE")
            .AsNoTracking()
            .ToListAsync(cancellationToken);
        return locked.Count > 0;
    }

    /// <summary>
    /// Weighs the files of a trip, of every kind, without reading them: the same count as
    /// <see cref="TripFileVolume.Of"/>.
    /// </summary>
    /// <param name="trip">The trip. Locked before an addition: no other file is added meanwhile.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>What they weigh.</returns>
    public async Task<TripFileVolume> WeighFilesAsync(TripId trip, CancellationToken cancellationToken)
    {
        var wishes = database.Wishes.Where(wish => wish.TripId == trip.Value);
        var images = await wishes.SelectMany(wish => wish.Images)
            .SumAsync(image => (long)image.ByteCount, cancellationToken);
        var attachments = await wishes.SelectMany(wish => wish.Attachments)
            .SumAsync(attachment => (long)attachment.ByteCount, cancellationToken);
        var pictures = await database.TripPictures.Where(picture => picture.TripId == trip.Value)
            .SumAsync(picture => (long)picture.ByteCount, cancellationToken);
        return new TripFileVolume(images + attachments + pictures);
    }

    #endregion Public Methods
}
