using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Voyager.Persistence.PostgreSql.Migrations
{
    /// <inheritdoc />
    public partial class WishPositionsAndMapUsage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "latitude",
                table: "wishes",
                type: "numeric(9,6)",
                precision: 9,
                scale: 6,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "longitude",
                table: "wishes",
                type: "numeric(9,6)",
                precision: 9,
                scale: 6,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "map_usage",
                columns: table => new
                {
                    month = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false),
                    use = table.Column<int>(type: "integer", nullable: false),
                    count = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_map_usage", x => new { x.month, x.use });
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_wishes_coordinates",
                table: "wishes",
                sql: "(latitude IS NULL) = (longitude IS NULL) AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "map_usage");

            migrationBuilder.DropCheckConstraint(
                name: "ck_wishes_coordinates",
                table: "wishes");

            migrationBuilder.DropColumn(
                name: "latitude",
                table: "wishes");

            migrationBuilder.DropColumn(
                name: "longitude",
                table: "wishes");
        }
    }
}
