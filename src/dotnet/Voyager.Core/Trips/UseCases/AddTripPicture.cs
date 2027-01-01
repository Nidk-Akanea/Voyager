using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Adds a picture to a trip, to put it behind the trip: any member of its group may, and all of them see it. It is not behind
/// the trip until a member chooses it (<see cref="ChangeTripAmbience"/>).
/// </summary>
/// <param name="pictures">Where the pictures are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
/// <param name="clock">Gives the time of the addition.</param>
public sealed class AddTripPicture(
    ITripPictureRepository pictures,
    ITripRepository trips,
    IGroupMembership groups,
    IClock clock)
{
    #region Public Methods

    /// <summary>Adds the picture.</summary>
    /// <param name="command">Which trip, and the files of the picture.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>
    /// Nothing, also when it was sent again; or why it is refused: trip not found, what <see cref="ImageFiles.Read"/>,
    /// <see cref="TripPicture.Create"/> or <see cref="TripPictures.Add"/> refuses.
    /// </returns>
    public async Task<Result<Unit>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await TripAccess.FindVisibleAsync(trips, groups, command.Caller, command.Trip, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<Unit>(access.Error);
        }

        var files = ImageFiles.Read(command.Image, command.Thumbnail);
        if (files.IsFailure)
        {
            return Result.Failure<Unit>(files.Error);
        }

        var picture = TripPicture.Create(command.Id, command.Caller, clock.GetCurrentInstant(), files.Value);
        return picture.IsFailure
            ? Result.Failure<Unit>(picture.Error)
            : await pictures.AddAsync(command.Trip, picture.Value, files.Value, cancellationToken);
    }

    #endregion Public Methods

    #region Types

    /// <summary>What to add.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Trip">The trip.</param>
    /// <param name="Id">The identifier the app made for the picture.</param>
    /// <param name="Image">The bytes of the picture to show.</param>
    /// <param name="Thumbnail">The bytes of its thumbnail.</param>
    public sealed record Command(
        UserId Caller,
        TripId Trip,
        TripPictureId Id,
        ReadOnlyMemory<byte> Image,
        ReadOnlyMemory<byte> Thumbnail);

    #endregion Types
}
