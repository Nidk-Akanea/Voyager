using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using Npgsql;

using Voyager.Persistence.Maps;
using Voyager.Persistence.Trips;

namespace Voyager.Persistence.PostgreSql;

/// <summary>
/// Registers the PostgreSQL database of the group server (ADR-0004, ADR-0018).
/// </summary>
public static class PostgreSqlPersistenceExtensions
{
    #region Public Methods

    /// <summary>
    /// Registers <see cref="VoyagerDbContext"/> on PostgreSQL. The PostgreSQL migrations live in this assembly.
    /// The settings of the connection string that would put personal data in the logs (<c>Include Error Detail</c>,
    /// <c>Log Parameters</c>) are turned off, whatever it asks.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="connectionString">The connection string of the database (Aspire gives it as <c>ConnectionStrings:voyager</c>).</param>
    /// <returns>The same service collection, for chaining.</returns>
    /// <exception cref="ArgumentException">The connection string is empty or not valid; the message never repeats it, since it may hold a password.</exception>
    public static IServiceCollection AddVoyagerPostgreSql(this IServiceCollection services, string connectionString)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(connectionString);

        // Checked now, so that a mistake stops the server at startup instead of failing every call later.
        NpgsqlConnectionStringBuilder settings;
        try
        {
            settings = new NpgsqlConnectionStringBuilder(connectionString);
        }
        catch (ArgumentException)
        {
            // Without the inner exception: its message may quote the connection string, password included.
            throw new ArgumentException("The connection string of the database is not valid.", nameof(connectionString));
        }

        // The details of an error may quote a whole row, and the parameters of a command are the texts themselves, such
        // as the comment of an opinion. Neither may reach a log.
        settings.IncludeErrorDetail = false;
        settings.LogParameters = false;

        services.AddDbContext<VoyagerDbContext>(options => options.UseNpgsql(
            settings.ConnectionString,
            npgsql => npgsql.MigrationsAssembly(typeof(PostgreSqlPersistenceExtensions).Assembly.GetName().Name)));

        services.AddMapUsage();
        services.AddTripsRepositories();

        return services;
    }

    #endregion Public Methods
}
