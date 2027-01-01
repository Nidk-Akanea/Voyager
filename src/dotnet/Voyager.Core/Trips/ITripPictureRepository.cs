using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// Where the pictures of the trips and their files are kept. The changes of one trip wait for each other, those of its
/// wishes and of its ambience included: each one sees what the previous one wrote.
/// </summary>
public interface ITripPictureRepository
{
    /// <summary>
    /// Adds a picture and its files, in one change, by the rules of <see cref="TripPictures.Add"/>. Sent again, it changes
    /// nothing.
    /// </summary>
    /// <param name="trip">The trip.</param>
    /// <param name="picture">The picture.</param>
    /// <param name="files">Its files.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>
    /// Nothing once it is written; or why it is refused, with nothing written: <see cref="TripsErrors.TripNotFound"/>, or
    /// what <see cref="TripPictures.Add"/> refuses. An identifier already used in another trip is refused too.
    /// </returns>
    Task<Result<Unit>> AddAsync(
        TripId trip,
        TripPicture picture,
        ImageFiles files,
        CancellationToken cancellationToken);

    /// <summary>Lists the pictures of a trip, without their files.</summary>
    /// <param name="trip">The trip.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>The pictures; none for a trip that does not exist.</returns>
    Task<TripPictures> ListAsync(TripId trip, CancellationToken cancellationToken);

    /// <summary>Reads a file of a picture.</summary>
    /// <param name="trip">The trip.</param>
    /// <param name="picture">The picture.</param>
    /// <param name="size">Which of its files.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>The bytes, which nobody changes; null when the trip has no such picture.</returns>
    Task<ReadOnlyMemory<byte>?> ReadAsync(
        TripId trip,
        TripPictureId picture,
        ImageSize size,
        CancellationToken cancellationToken);

    /// <summary>
    /// Removes a picture and its files, for good. If it was behind the trip, the trip goes back, in the same change, to the
    /// image of the collection its ambience holds under a picture (<see cref="TripAmbience.Backdrop"/>), as visible as the
    /// picture was.
    /// </summary>
    /// <param name="trip">The trip.</param>
    /// <param name="picture">The picture.</param>
    /// <param name="cancellationToken">Stops the writing.</param>
    /// <returns>Nothing once it is removed; or <see cref="TripsErrors.PictureNotFound"/>.</returns>
    Task<Result<Unit>> RemoveAsync(TripId trip, TripPictureId picture, CancellationToken cancellationToken);

    /// <summary>
    /// Weighs all the files of a trip without reading them: the same count as <see cref="TripFileVolume.Of"/>.
    /// </summary>
    /// <param name="trip">The trip.</param>
    /// <param name="cancellationToken">Stops the reading.</param>
    /// <returns>What they weigh; nothing for a trip that does not exist.</returns>
    Task<TripFileVolume> WeighFilesAsync(TripId trip, CancellationToken cancellationToken);
}
