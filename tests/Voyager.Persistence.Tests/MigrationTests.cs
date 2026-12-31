using AwesomeAssertions;

using Microsoft.EntityFrameworkCore;

using Voyager.Core.Shared;
using Voyager.Core.Trips;
using Voyager.Persistence.Tests.Support;

namespace Voyager.Persistence.Tests;

[TestClass]
public sealed class MigrationTests
{
    private static TestDatabase _database = null!;

    [ClassCleanup]
    public static async Task CleanupAsync() => await _database.DisposeAsync();

    [ClassInitialize]
    public static async Task InitializeAsync(TestContext context)
    {
        ArgumentNullException.ThrowIfNull(context);

        _database = await TestDatabase.CreateAsync();
    }

    [TestMethod]
    public async Task Migrate_EmptyDatabase_CreatesTheTables()
    {
        var tables = await _database.ColumnAsync(
            "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'");

        tables.Should().Contain(
            [
                "travelers", "trips", "trip_travelers", "wishes", "wish_opinions", "wish_questions", "wish_answers", "wish_links",
                "wish_images", "wish_image_files", "wish_attachments", "wish_attachment_files", "map_usage",
            ]);
    }

    [TestMethod]
    public async Task Migrate_EmptyDatabase_KeepsTheMigrationInTheHistory()
    {
        await using var context = _database.CreateContext();

        var pending = await context.Database.GetPendingMigrationsAsync();
        var applied = await context.Database.GetAppliedMigrationsAsync();

        pending.Should().BeEmpty();
        applied.Should().NotBeEmpty();
    }

    [TestMethod]
    public async Task Migrate_EmptyDatabase_IsUpToDateWithTheModel()
    {
        await using var context = _database.CreateContext();

        var hasPendingChanges = context.Database.HasPendingModelChanges();

        hasPendingChanges.Should().BeFalse("the migration must be remade when the model changes");
    }

    [TestMethod]
    public async Task Migrate_EmptyDatabase_CreatesTheUniqueProfileIndexOfTheOwner()
    {
        var definitions = await _database.ColumnAsync(
            "SELECT indexdef FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'ux_travelers_profile_per_owner'");

        var definition = definitions.Should().ContainSingle().Subject;
        definition.Should().Contain("UNIQUE").And.Contain("owner_id").And.Contain("WHERE");
    }

    [TestMethod]
    public async Task Migrate_AppliedTwice_ChangesNothing()
    {
        await using var context = _database.CreateContext();

        var again = async () => await context.Database.MigrateAsync();

        await again.Should().NotThrowAsync();
    }

    [TestMethod]
    public async Task Migrate_TripMadeBeforeTheAgreement_AsksForSixtyPercent()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var context = database.CreateContext();
        var trip = await database.SeedAsync(new TripBuilder().WithAgreementThreshold(80).Build());

        // Back to the tables before the threshold, which forgets it, then forward again.
        await context.Database.MigrateAsync("WishQuestions");
        await context.Database.MigrateAsync();

        (await database.Trips.FindAsync(trip.Id, CancellationToken.None))!.AgreementThreshold.Should().Be(60);
    }

    [TestMethod]
    public async Task Migrate_TripMadeBeforeTheAmbience_HasTheSeaAtSixtyPercent()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var context = database.CreateContext();
        var trip = await database.SeedAsync(new TripBuilder().WithAmbience(Backdrop.City, 0).Build());

        // Back to the tables before the ambience, which forgets it, then forward again.
        await context.Database.MigrateAsync("WishAttachments");
        await context.Database.MigrateAsync();

        (await database.Trips.FindAsync(trip.Id, CancellationToken.None))!.Ambience.Should().Be(TripAmbience.Default);
    }

    [TestMethod]
    public async Task Migrate_NoteWrittenBeforeTheFormatting_ReadsTheSameAndGoesBack()
    {
        const string note = "Prix : 2 * 15, voir *ici*\n\n  - \"kayak\" \\ 1. \U0001F6F6\n**fin**";
        await using var database = await TestDatabase.CreateAsync();
        await using var context = database.CreateContext();
        var trip = await database.SeedAsync(new TripBuilder().Build());
        var (kayak, sailing) = (WishId.New(), WishId.New());

        // Back to the tables before the formatting. Plain SQL, since the repository already writes the new columns.
        await context.Database.MigrateAsync("WishTiming");
        foreach (var (id, text) in new[] { (kayak, note), (sailing, (string?)null) })
        {
            await context.Database.ExecuteSqlAsync(
                $"""
                INSERT INTO wishes (id, trip_id, author_id, created_at, text, note, kind, status, position)
                VALUES ({id.Value}, {trip.Id.Value}, {trip.CreatorId.Value}, now(), 'Kayak', {text}, {(int)WishKind.Activity}, 0, 0)
                """);
        }

        await context.Database.MigrateAsync();

        var kept = (await database.Wishes.FindAsync(kayak, CancellationToken.None))!.Note;
        kept.Version.Should().Be(0);
        kept.Text!.ToPlainText().Should().Be(note);
        kept.Text.Blocks.Should().OnlyContain(block => block.Kind == FormattedBlockKind.Paragraph);
        kept.Text.Blocks.SelectMany(block => block.Runs).Should().OnlyContain(run => !run.IsBold && !run.IsItalic);
        (await database.Wishes.FindAsync(sailing, CancellationToken.None))!.Note.Should().Be(WishNote.None);

        await context.Database.MigrateAsync("WishTiming");
        (await database.ColumnAsync("SELECT note FROM wishes WHERE note IS NOT NULL")).Should().Equal(note);
    }

    [TestMethod]
    public async Task Migrate_WishesNotedBeforeTheBoard_BecomeNewWithoutOpinions()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var context = database.CreateContext();
        var trip = await database.SeedAsync(new TripBuilder().Build());
        var wish = WishId.New();

        // Back to the tables before the board. Plain SQL, since the repository already writes the new columns.
        await context.Database.MigrateAsync("Wishes");
        await context.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO wishes (id, trip_id, author_id, created_at, text, kind, position)
            VALUES ({wish.Value}, {trip.Id.Value}, {trip.CreatorId.Value}, now(), 'Kayak', {(int)WishKind.Activity}, 0)
            """);

        await context.Database.MigrateAsync();

        var kept = await database.Wishes.FindAsync(wish, CancellationToken.None);
        kept!.Text.Should().Be("Kayak");
        kept.Standing.Status.Should().Be(WishStatus.New);
        kept.Standing.Opinions.Should().BeEmpty();
    }
}
