using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using NodaTime;
using NodaTime.Text;

namespace Voyager.Persistence.Maps;

/// <summary>The table of the count of the requests of the maps: a line for each month and each use.</summary>
internal sealed class MapUsageConfiguration : IEntityTypeConfiguration<MapUsageRow>
{
    #region Fields

    // "2026-12".
    private const int MONTH_LENGTH = 7;

    #endregion Fields

    #region Public Methods

    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<MapUsageRow> builder)
    {
        ArgumentNullException.ThrowIfNull(builder);

        builder.ToTable("map_usage");
        builder.HasKey(row => new { row.Month, row.Use }).HasName("pk_map_usage");
        builder.Property(row => row.Month)
            .HasColumnName("month")
            .HasMaxLength(MONTH_LENGTH)
            .HasConversion(month => ToText(month), text => ToMonth(text));
        builder.Property(row => row.Use).HasColumnName("use");
        builder.Property(row => row.Count).HasColumnName("count");
    }

    /// <summary>A month as the table keeps it.</summary>
    /// <param name="month">The month.</param>
    /// <returns>Its text, such as <c>2026-12</c>.</returns>
    public static string ToText(YearMonth month) => YearMonthPattern.Iso.Format(month);

    #endregion Public Methods

    #region Private Methods

    private static YearMonth ToMonth(string text) => YearMonthPattern.Iso.Parse(text).GetValueOrThrow();

    #endregion Private Methods
}
