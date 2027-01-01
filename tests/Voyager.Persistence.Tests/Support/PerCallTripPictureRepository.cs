using Voyager.Core.Shared;
using Voyager.Core.Trips;
using Voyager.Persistence.Trips;

namespace Voyager.Persistence.Tests.Support;

/// <summary>A repository of the pictures that takes a new context for each call, like each request of the server.</summary>
internal sealed class PerCallTripPictureRepository(TestDatabase database) : ITripPictureRepository
{
    public async Task<Result<Unit>> AddAsync(
        TripId trip,
        TripPicture picture,
        ImageFiles files,
        CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new TripPictureRepository(context).AddAsync(trip, picture, files, cancellationToken);
    }

    public async Task<TripPictures> ListAsync(TripId trip, CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new TripPictureRepository(context).ListAsync(trip, cancellationToken);
    }

    public async Task<ReadOnlyMemory<byte>?> ReadAsync(
        TripId trip,
        TripPictureId picture,
        ImageSize size,
        CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new TripPictureRepository(context).ReadAsync(trip, picture, size, cancellationToken);
    }

    public async Task<Result<Unit>> RemoveAsync(TripId trip, TripPictureId picture, CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new TripPictureRepository(context).RemoveAsync(trip, picture, cancellationToken);
    }

    public async Task<TripFileVolume> WeighFilesAsync(TripId trip, CancellationToken cancellationToken)
    {
        await using var context = database.CreateContext();
        return await new TripPictureRepository(context).WeighFilesAsync(trip, cancellationToken);
    }
}
