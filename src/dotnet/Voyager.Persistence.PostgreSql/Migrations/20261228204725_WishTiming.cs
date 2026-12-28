using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Voyager.Persistence.PostgreSql.Migrations
{
    /// <inheritdoc />
    public partial class WishTiming : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "duration_days",
                table: "wishes",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "duration_kind",
                table: "wishes",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "period_month",
                table: "wishes",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "period_season",
                table: "wishes",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "period_year",
                table: "wishes",
                type: "integer",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_wishes_duration",
                table: "wishes",
                sql: "(duration_days IS NOT NULL) = (duration_kind IS NOT NULL AND duration_kind = 4)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_wishes_period",
                table: "wishes",
                sql: "(period_season IS NULL OR period_month IS NULL) AND period_month BETWEEN 1 AND 12");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_wishes_duration",
                table: "wishes");

            migrationBuilder.DropCheckConstraint(
                name: "ck_wishes_period",
                table: "wishes");

            migrationBuilder.DropColumn(
                name: "duration_days",
                table: "wishes");

            migrationBuilder.DropColumn(
                name: "duration_kind",
                table: "wishes");

            migrationBuilder.DropColumn(
                name: "period_month",
                table: "wishes");

            migrationBuilder.DropColumn(
                name: "period_season",
                table: "wishes");

            migrationBuilder.DropColumn(
                name: "period_year",
                table: "wishes");
        }
    }
}
