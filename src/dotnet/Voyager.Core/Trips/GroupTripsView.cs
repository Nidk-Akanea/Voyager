namespace Voyager.Core.Trips;

/// <summary>
/// The trips of a group as the home shows them to one of its members.
/// </summary>
/// <param name="Trips">The trips, in the order they were created.</param>
/// <param name="Travelers">Their travelers in full, once each, whatever the number of trips they are in.</param>
/// <param name="AwaitedOpinions">
/// How many wishes of a trip await the opinion of the member (<see cref="WishBoard.AwaitingOpinions"/>); a trip without any is
/// left out.
/// </param>
public sealed record GroupTripsView(
    IReadOnlyList<Trip> Trips,
    IReadOnlyList<Traveler> Travelers,
    IReadOnlyDictionary<TripId, int> AwaitedOpinions);
