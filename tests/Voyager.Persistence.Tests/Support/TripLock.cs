using System.Diagnostics;

using AwesomeAssertions;

using Microsoft.EntityFrameworkCore;

using Voyager.Core.Trips;

namespace Voyager.Persistence.Tests.Support;

/// <summary>Another member in the middle of a change of the wishes of a trip, and what the others do meanwhile.</summary>
internal static class TripLock
{
    /// <summary>Locks a trip as the repositories do, until the transaction of the context ends.</summary>
    /// <param name="context">The context of the other member, in a transaction.</param>
    /// <param name="trip">The trip.</param>
    /// <returns>A task that ends once the trip is locked.</returns>
    public static async Task LockTripAsync(this VoyagerDbContext context, TripId trip) =>
        await context.Database.ExecuteSqlAsync($"SELECT 1 FROM trips WHERE id = {trip.Value} FOR NO KEY UPDATE");

    /// <summary>
    /// Checks that a change waits for the lock: until PostgreSQL itself says that a session of this database waits. A
    /// delay alone could end before the change has even started, on a slow machine.
    /// </summary>
    /// <param name="database">The database.</param>
    /// <param name="change">The change.</param>
    /// <returns>A task that ends once the change waits.</returns>
    public static async Task ShouldStillWaitAsync(this TestDatabase database, Task change)
    {
        const string blockedSessions =
            "SELECT pid::text FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'";

        var elapsed = Stopwatch.StartNew();
        while ((await database.ColumnAsync(blockedSessions)).Count == 0)
        {
            change.IsCompleted.Should().BeFalse("the trip is locked by another change");
            elapsed.Elapsed.Should().BeLessThan(TimeSpan.FromSeconds(30), "the change should reach the lock of the trip");
            await Task.Delay(TimeSpan.FromMilliseconds(20));
        }

        change.IsCompleted.Should().BeFalse("the trip is locked by another change");
    }
}
