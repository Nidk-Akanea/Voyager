using Microsoft.EntityFrameworkCore;

using Voyager.Persistence.Maps;
using Voyager.Persistence.Trips;

namespace Voyager.Persistence;

/// <summary>
/// The Voyager database of the group server (PostgreSQL, ADR-0018): the trips, the travelers, the wishes and the count
/// of the requests of the maps, for now.
/// </summary>
/// <param name="options">The provider and connection chosen by the host.</param>
public sealed class VoyagerDbContext(DbContextOptions<VoyagerDbContext> options) : DbContext(options)
{
    #region Properties

    internal DbSet<MapUsageRow> MapUsage => Set<MapUsageRow>();

    internal DbSet<TravelerRow> Travelers => Set<TravelerRow>();

    internal DbSet<TripPictureFileRow> TripPictureFiles => Set<TripPictureFileRow>();

    internal DbSet<TripPictureRow> TripPictures => Set<TripPictureRow>();

    internal DbSet<TripRow> Trips => Set<TripRow>();

    internal DbSet<TripTravelerRow> TripTravelers => Set<TripTravelerRow>();

    internal DbSet<WishAnswerRow> WishAnswers => Set<WishAnswerRow>();

    internal DbSet<WishAttachmentFileRow> WishAttachmentFiles => Set<WishAttachmentFileRow>();

    internal DbSet<WishAttachmentRow> WishAttachments => Set<WishAttachmentRow>();

    internal DbSet<WishImageFileRow> WishImageFiles => Set<WishImageFileRow>();

    internal DbSet<WishImageRow> WishImages => Set<WishImageRow>();

    internal DbSet<WishLinkRow> WishLinks => Set<WishLinkRow>();

    internal DbSet<WishOpinionRow> WishOpinions => Set<WishOpinionRow>();

    internal DbSet<WishQuestionRow> WishQuestions => Set<WishQuestionRow>();

    internal DbSet<WishRow> Wishes => Set<WishRow>();

    #endregion Properties

    #region Protected Methods

    /// <inheritdoc />
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfiguration(new MapUsageConfiguration());
        modelBuilder.ApplyConfiguration(new TravelerConfiguration());
        modelBuilder.ApplyConfiguration(new TripConfiguration());
        modelBuilder.ApplyConfiguration(new TripPictureConfiguration());
        modelBuilder.ApplyConfiguration(new TripPictureFileConfiguration());
        modelBuilder.ApplyConfiguration(new TripTravelerConfiguration());
        modelBuilder.ApplyConfiguration(new WishConfiguration());
        modelBuilder.ApplyConfiguration(new WishOpinionConfiguration());
        modelBuilder.ApplyConfiguration(new WishQuestionConfiguration());
        modelBuilder.ApplyConfiguration(new WishAnswerConfiguration());
        modelBuilder.ApplyConfiguration(new WishLinkConfiguration());
        modelBuilder.ApplyConfiguration(new WishImageConfiguration());
        modelBuilder.ApplyConfiguration(new WishImageFileConfiguration());
        modelBuilder.ApplyConfiguration(new WishAttachmentConfiguration());
        modelBuilder.ApplyConfiguration(new WishAttachmentFileConfiguration());
    }

    #endregion Protected Methods
}
