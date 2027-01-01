using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Support;

/// <summary>The pictures of the trips of the test, as the port promises; the trips hold what is known of them.</summary>
/// <param name="trips">The trips of the same test.</param>
/// <param name="wishes">Their wishes, whose files take room too.</param>
internal sealed class InMemoryTripPictureRepository(InMemoryTripRepository trips, InMemoryWishRepository wishes)
    : ITripPictureRepository
{
    #region Fields

    private readonly Dictionary<TripPictureId, ImageFiles> _files = [];

    #endregion Fields

    #region Public Methods

    public Task<Result<Unit>> AddAsync(
        TripId trip,
        TripPicture picture,
        ImageFiles files,
        CancellationToken cancellationToken) =>
        Task.FromResult(Add(trip, picture, files));

    public Task<TripPictures> ListAsync(TripId trip, CancellationToken cancellationToken) =>
        Task.FromResult(trips.PicturesOf(trip));

    public Task<ReadOnlyMemory<byte>?> ReadAsync(
        TripId trip,
        TripPictureId picture,
        ImageSize size,
        CancellationToken cancellationToken) =>
        Task.FromResult(
            trips.PicturesOf(trip).All.Any(other => other.Id == picture) && _files.TryGetValue(picture, out var files)
                ? (size == ImageSize.Thumbnail ? files.Thumbnail : files.Full).Content
                : (ReadOnlyMemory<byte>?)null);

    public Task<Result<Unit>> RemoveAsync(TripId trip, TripPictureId picture, CancellationToken cancellationToken)
    {
        var present = trips.PicturesOf(trip);
        if (!present.All.Any(other => other.Id == picture))
        {
            return Task.FromResult(Result.Failure<Unit>(TripsErrors.PictureNotFound));
        }

        trips.SetPictures(trip, new TripPictures(present.All.Where(other => other.Id != picture)));
        _files.Remove(picture);
        return Task.FromResult(Result.Success());
    }

    public Task<TripFileVolume> WeighFilesAsync(TripId trip, CancellationToken cancellationToken) =>
        Task.FromResult(wishes.WeighFiles(trip));

    #endregion Public Methods

    #region Private Methods

    private Result<Unit> Add(TripId trip, TripPicture picture, ImageFiles files)
    {
        if (trips.Find(trip) is null)
        {
            return Result.Failure<Unit>(TripsErrors.TripNotFound);
        }

        var present = trips.PicturesOf(trip);
        var added = present.Add(picture, wishes.WeighFiles(trip));
        if (added.IsFailure)
        {
            return Result.Failure<Unit>(added.Error);
        }

        if (added.Value != present)
        {
            if (trips.HasPicture(picture.Id))
            {
                return Result.Failure<Unit>(TripsErrors.IdAlreadyUsed);
            }

            trips.SetPictures(trip, added.Value);
            _files[picture.Id] = files;
        }

        return Result.Success();
    }

    #endregion Private Methods
}
