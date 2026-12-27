using NodaTime;

namespace Voyager.Core.Trips;

/// <summary>
/// The instants as the storage keeps them, to the microsecond: what is kept reads back the same.
/// </summary>
internal static class StoredInstant
{
    #region Public Methods

    /// <summary>Drops what is smaller than a microsecond.</summary>
    /// <param name="instant">The instant.</param>
    /// <returns>The instant the storage will give back.</returns>
    public static Instant From(Instant instant)
    {
        const long ticksPerMicrosecond = NodaConstants.TicksPerMillisecond / 1000;
        return Instant.FromUnixTimeTicks(instant.ToUnixTimeTicks() / ticksPerMicrosecond * ticksPerMicrosecond);
    }

    #endregion Public Methods
}
