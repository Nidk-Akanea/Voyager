using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Voyager.Persistence.PostgreSql.Migrations
{
    /// <inheritdoc />
    public partial class TripPictures : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "backdrop_picture_id",
                table: "trips",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "trip_pictures",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    author_id = table.Column<Guid>(type: "uuid", nullable: false),
                    byte_count = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    fingerprint = table.Column<string>(type: "text", nullable: false),
                    trip_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_trip_pictures", x => x.id);
                    table.ForeignKey(
                        name: "FK_trip_pictures_trips_trip_id",
                        column: x => x.trip_id,
                        principalTable: "trips",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "trip_picture_files",
                columns: table => new
                {
                    picture_id = table.Column<Guid>(type: "uuid", nullable: false),
                    size = table.Column<int>(type: "integer", nullable: false),
                    content = table.Column<byte[]>(type: "bytea", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_trip_picture_files", x => new { x.picture_id, x.size });
                    table.ForeignKey(
                        name: "FK_trip_picture_files_trip_pictures_picture_id",
                        column: x => x.picture_id,
                        principalTable: "trip_pictures",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_trips_backdrop_picture_id",
                table: "trips",
                column: "backdrop_picture_id");

            migrationBuilder.CreateIndex(
                name: "ix_trip_pictures_trip_id",
                table: "trip_pictures",
                column: "trip_id");

            migrationBuilder.AddForeignKey(
                name: "FK_trips_trip_pictures_backdrop_picture_id",
                table: "trips",
                column: "backdrop_picture_id",
                principalTable: "trip_pictures",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_trips_trip_pictures_backdrop_picture_id",
                table: "trips");

            migrationBuilder.DropTable(
                name: "trip_picture_files");

            migrationBuilder.DropTable(
                name: "trip_pictures");

            migrationBuilder.DropIndex(
                name: "ix_trips_backdrop_picture_id",
                table: "trips");

            migrationBuilder.DropColumn(
                name: "backdrop_picture_id",
                table: "trips");
        }
    }
}
