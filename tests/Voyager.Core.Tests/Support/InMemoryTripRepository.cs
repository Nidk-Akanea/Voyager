using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Support;

/// <summary>
/// The trips of the test, kept in the order they were added, as the port promises. Each change touches only what it is
/// about, as the port promises too.
/// </summary>
internal sealed class InMemoryTripRepository : ITripRepository
{
    #region Fields

    private readonly Dictionary<TripId, TripPictures> _pictures = [];
    private readonly List<Trip> _trips = [];

    #endregion Fields

    #region Properties

    public IReadOnlyList<Trip> All => _trips;

    /// <summary>What else goes with a deleted trip, in the same change: its wishes, as the port promises.</summary>
    public Action<TripId>? Deleted { get; set; }

    #endregion Properties

    #region Public Methods

    public void Add(Trip trip) => _trips.Add(trip);

    public Task AddTravelerAsync(TripId trip, TravelerId traveler, CancellationToken cancellationToken)
    {
        Change(trip, found => found.WithTraveler(traveler));
        return Task.CompletedTask;
    }

    public Task ChangeAgreementThresholdAsync(TripId trip, int threshold, CancellationToken cancellationToken)
    {
        Change(trip, found => found.ChangeAgreementThreshold(threshold).Value);
        return Task.CompletedTask;
    }

    public Task<Result<Unit>> ChangeAmbienceAsync(
        TripId trip,
        TripAmbience ambience,
        CancellationToken cancellationToken)
    {
        if (Find(trip) is null)
        {
            return Task.FromResult(Result.Failure<Unit>(TripsErrors.TripNotFound));
        }

        if (ambience.Picture is { } picture && !PicturesOf(trip).All.Any(other => other.Id == picture))
        {
            return Task.FromResult(Result.Failure<Unit>(TripsErrors.PictureNotFound));
        }

        Change(trip, found => With(found, ambience));
        return Task.FromResult(Result.Success());
    }

    public Task DeleteAsync(TripId id, CancellationToken cancellationToken)
    {
        _trips.RemoveAll(trip => trip.Id == id);
        _pictures.Remove(id);
        Deleted?.Invoke(id);
        return Task.CompletedTask;
    }

    public Trip? Find(TripId id) => _trips.Find(trip => trip.Id == id);

    public Task<Trip?> FindAsync(TripId id, CancellationToken cancellationToken) => Task.FromResult(Find(id));

    public Task<IReadOnlyList<Trip>> ListByGroupAsync(GroupId group, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Trip>>([.. _trips.Where(trip => trip.GroupId == group)]);

    public Task<IReadOnlyList<Trip>> ListByTravelerAsync(TravelerId traveler, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Trip>>([.. _trips.Where(trip => trip.Includes(traveler))]);

    /// <summary>The pictures of a trip, which <see cref="InMemoryTripPictureRepository"/> changes.</summary>
    public TripPictures PicturesOf(TripId trip) => _pictures.GetValueOrDefault(trip, TripPictures.None);

    /// <summary>Whether a picture of any trip has this identifier.</summary>
    public bool HasPicture(TripPictureId picture) =>
        _pictures.Values.Any(pictures => pictures.All.Any(other => other.Id == picture));

    /// <summary>Gives a trip these pictures. Without the one behind it, it goes back to its image of the collection.</summary>
    public void SetPictures(TripId trip, TripPictures pictures)
    {
        _pictures[trip] = pictures;
        Change(
            trip,
            found => found.Ambience.Picture is { } shown && !pictures.All.Any(other => other.Id == shown)
                ? With(found, TripAmbience.Restore(found.Ambience.Backdrop, null, found.Ambience.Presence))
                : found);
    }

    public Task RemoveTravelerAsync(TripId trip, TravelerId traveler, CancellationToken cancellationToken)
    {
        Change(trip, found => found.WithoutTraveler(traveler));
        return Task.CompletedTask;
    }

    public Task RenameAsync(TripId trip, string name, CancellationToken cancellationToken)
    {
        Change(trip, found => found.Rename(name).Value);
        return Task.CompletedTask;
    }

    public Task<bool> TryAddAsync(Trip trip, CancellationToken cancellationToken)
    {
        if (Find(trip.Id) is not null)
        {
            return Task.FromResult(false);
        }

        _trips.Add(trip);
        return Task.FromResult(true);
    }

    #endregion Public Methods

    #region Private Methods

    private static Trip With(Trip trip, TripAmbience ambience) =>
        Trip.Restore(
            trip.Id, trip.GroupId, trip.CreatorId, trip.Name, trip.AgreementThreshold, ambience, trip.Travelers);

    private void Change(TripId id, Func<Trip, Trip> change)
    {
        var index = _trips.FindIndex(trip => trip.Id == id);
        if (index >= 0)
        {
            _trips[index] = change(_trips[index]);
        }
    }

    #endregion Private Methods
}
