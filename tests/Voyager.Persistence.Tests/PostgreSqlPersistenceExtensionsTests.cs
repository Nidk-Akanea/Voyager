using AwesomeAssertions;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using Npgsql;

using Voyager.Persistence.PostgreSql;

namespace Voyager.Persistence.Tests;

[TestClass]
public sealed class PostgreSqlPersistenceExtensionsTests
{
    [TestMethod]
    public async Task AddVoyagerPostgreSql_PersonalDataInLogsAskedByTheHost_IsTurnedOffAndTheRestIsKept()
    {
        const string asked =
            "Host=db.example;Database=voyager;Username=voyager;Timeout=7;Include Error Detail=true;Log Parameters=true";
        await using var provider = new ServiceCollection().AddVoyagerPostgreSql(asked).BuildServiceProvider();
        await using var scope = provider.CreateAsyncScope();

        var used = scope.ServiceProvider.GetRequiredService<VoyagerDbContext>().Database.GetConnectionString();

        var settings = new NpgsqlConnectionStringBuilder(used);
        settings.IncludeErrorDetail.Should().BeFalse("the detail of an error may quote a whole row, such as the note of a wish");
        settings.LogParameters.Should().BeFalse("the parameters are the texts themselves");
        settings.Host.Should().Be("db.example");
        settings.Database.Should().Be("voyager");
        settings.Username.Should().Be("voyager");
        settings.Timeout.Should().Be(7);
    }
}
