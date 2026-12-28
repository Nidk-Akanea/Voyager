using Google.Type;

using Voyager.Contracts.Maps.V1;
using Voyager.Core.Shared;

namespace Voyager.GroupServer.Api;

/// <summary>The points and the areas of the Earth in the messages.</summary>
internal static class GeoMessages
{
    #region Public Methods

    /// <summary>A point.</summary>
    /// <param name="point">The point.</param>
    /// <returns>Its counterpart in the messages: a double holds its six decimals exactly enough to give them back.</returns>
    public static LatLng ToMessage(GeoPoint point) => ToMessage(point.Latitude, point.Longitude);

    /// <summary>An area.</summary>
    /// <param name="area">The area.</param>
    /// <returns>Its counterpart in the messages.</returns>
    public static MapArea ToMessage(GeoArea area) => new()
    {
        SouthWest = ToMessage(area.South, area.West),
        NorthEast = ToMessage(area.North, area.East),
    };

    #endregion Public Methods

    #region Private Methods

    private static LatLng ToMessage(decimal latitude, decimal longitude) =>
        new() { Latitude = (double)latitude, Longitude = (double)longitude };

    #endregion Private Methods
}
