namespace Voyager.Core.Trips;

/// <summary>The pictures of a trip, as its members see them: with how much room the files of the trip take.</summary>
/// <param name="Pictures">The pictures, from the oldest.</param>
/// <param name="FileVolume">What all the files of the trip weigh together.</param>
public sealed record TripPicturesView(TripPictures Pictures, TripFileVolume FileVolume);
