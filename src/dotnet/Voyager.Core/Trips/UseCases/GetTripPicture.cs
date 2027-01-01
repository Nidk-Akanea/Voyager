using Voyager.Core.Shared;

namespace Voyager.Core.Trips.UseCases;

/// <summary>
/// Gives a file of a picture of a trip, to a member of its group.
/// </summary>
/// <param name="pictures">Where the pictures are kept.</param>
/// <param name="trips">Where the trips are kept.</param>
/// <param name="groups">Who is in which group.</param>
public sealed class GetTripPicture(ITripPictureRepository pictures, ITripRepository trips, IGroupMembership groups)
{
    #region Public Methods

    /// <summary>Reads the file.</summary>
    /// <param name="command">Which picture, and which of its files.</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>Its bytes; or why not: trip not found, or <see cref="TripsErrors.PictureNotFound"/>.</returns>
    public async Task<Result<ReadOnlyMemory<byte>>> ExecuteAsync(Command command, CancellationToken cancellationToken)
    {
        var access = await TripAccess.FindVisibleAsync(trips, groups, command.Caller, command.Trip, cancellationToken);
        if (access.IsFailure)
        {
            return Result.Failure<ReadOnlyMemory<byte>>(access.Error);
        }

        return await pictures.ReadAsync(command.Trip, command.Picture, command.Size, cancellationToken) is { } content
            ? Result.Success(content)
            : Result.Failure<ReadOnlyMemory<byte>>(TripsErrors.PictureNotFound);
    }

    #endregion Public Methods

    #region Types

    /// <summary>Which file to read.</summary>
    /// <param name="Caller">The member who asks.</param>
    /// <param name="Trip">The trip.</param>
    /// <param name="Picture">The picture.</param>
    /// <param name="Size">Which of its files.</param>
    public sealed record Command(UserId Caller, TripId Trip, TripPictureId Picture, ImageSize Size);

    #endregion Types
}
