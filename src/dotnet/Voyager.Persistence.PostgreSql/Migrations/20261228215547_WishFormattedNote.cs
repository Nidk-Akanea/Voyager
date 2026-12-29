using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Voyager.Persistence.PostgreSql.Migrations
{
    /// <inheritdoc />
    public partial class WishFormattedNote : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "note",
                table: "wishes",
                newName: "formatted_note");

            // Completed by hand: PostgreSQL does not read a plain text as JSON. Each line of a note becomes a paragraph (kind 1),
            // even empty, and nothing in it is interpreted: the notes read as before (ADR-0022).
            migrationBuilder.Sql(
                """
                UPDATE wishes
                SET formatted_note = (
                    SELECT jsonb_agg(
                        jsonb_build_object(
                            'kind', 1,
                            'runs', CASE WHEN line = '' THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object('text', line)) END)
                        ORDER BY number)::text
                    FROM string_to_table(formatted_note, chr(10)) WITH ORDINALITY AS lines (line, number))
                WHERE formatted_note IS NOT NULL;
                """);
            migrationBuilder.Sql("ALTER TABLE wishes ALTER COLUMN formatted_note TYPE jsonb USING formatted_note::jsonb;");

            migrationBuilder.AddColumn<int>(
                name: "note_version",
                table: "wishes",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "note_version",
                table: "wishes");

            migrationBuilder.RenameColumn(
                name: "formatted_note",
                table: "wishes",
                newName: "note");

            // Completed by hand, as above: the notes keep their text and lose their formatting.
            migrationBuilder.Sql("ALTER TABLE wishes ALTER COLUMN note TYPE text USING note::text;");
            migrationBuilder.Sql(
                """
                UPDATE wishes
                SET note = (
                    SELECT string_agg(
                        (SELECT coalesce(string_agg(run ->> 'text', '' ORDER BY place), '')
                         FROM jsonb_array_elements(block -> 'runs') WITH ORDINALITY AS runs (run, place)),
                        chr(10) ORDER BY number)
                    FROM jsonb_array_elements(note::jsonb) WITH ORDINALITY AS blocks (block, number))
                WHERE note IS NOT NULL;
                """);
        }
    }
}
