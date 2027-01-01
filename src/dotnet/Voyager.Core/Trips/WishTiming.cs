using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// When and for how long, as a wish of the type time says it (<see cref="Wish.CanHaveTiming"/>): a period, a duration, both
/// or none. They stay general: no date nor number of nights comes from them, and the text of the wish does not follow
/// them.
/// </summary>
/// <param name="Period">When; null for none.</param>
/// <param name="Duration">For how long; null for none.</param>
public sealed record WishTiming(WishPeriod? Period, WishDuration? Duration)
{
    #region Fields

    /// <summary>Neither a period nor a duration.</summary>
    public static readonly WishTiming None = new(null, null);

    #endregion Fields

    #region Public Methods

    /// <summary>Checks what a member chose.</summary>
    /// <param name="timing">The period and the duration.</param>
    /// <returns>
    /// The same; or why it is refused: a period or a duration that cannot be read, on <see cref="TripsErrors.PERIOD_FIELD"/>
    /// or <see cref="TripsErrors.DURATION_FIELD"/>, or a year or a number of days out of its range.
    /// </returns>
    public static Result<WishTiming> Validate(WishTiming timing)
    {
        ArgumentNullException.ThrowIfNull(timing);
        return timing switch
        {
            { Period: { } period } when !IsReadable(period) => Refuse(TripsErrors.PERIOD_FIELD, TripsErrors.MALFORMED),
            { Period.Year: < WishPeriod.MINIMUM_YEAR or > WishPeriod.MAXIMUM_YEAR } =>
                Refuse(TripsErrors.YEAR_FIELD, TripsErrors.OUT_OF_RANGE),
            { Duration: { } duration } when !IsReadable(duration) => Refuse(TripsErrors.DURATION_FIELD, TripsErrors.MALFORMED),
            { Duration.Days: < WishDuration.MINIMUM_DAYS or > WishDuration.MAXIMUM_DAYS } =>
                Refuse(TripsErrors.DAYS_FIELD, TripsErrors.OUT_OF_RANGE),
            _ => Result.Success(timing),
        };
    }

    /// <summary>
    /// Decides what the period and the duration become when a member changes these: each of them apart, as
    /// <see cref="WishDetails.Change"/> does.
    /// </summary>
    /// <param name="wanted">What the member chose, already checked.</param>
    /// <param name="read">What they read before; null when they did not say, and both are then replaced.</param>
    /// <returns>
    /// Both; or <see cref="TripsErrors.PeriodChanged"/> or <see cref="TripsErrors.DurationChanged"/> when another member
    /// changed the same one meanwhile.
    /// </returns>
    public Result<WishTiming> Change(WishTiming wanted, WishTiming? read)
    {
        ArgumentNullException.ThrowIfNull(wanted);
        var period = ReadValue.Merge(
            Period, wanted.Period, read is null ? null : new(read.Period), TripsErrors.PeriodChanged);
        if (period.IsFailure)
        {
            return Result.Failure<WishTiming>(period.Error);
        }

        var duration = ReadValue.Merge(
            Duration, wanted.Duration, read is null ? null : new(read.Duration), TripsErrors.DurationChanged);
        return duration.IsFailure
            ? Result.Failure<WishTiming>(duration.Error)
            : Result.Success(new WishTiming(period.Value, duration.Value));
    }

    #endregion Public Methods

    #region Private Methods

    // It says something, and never both a season and a month; the one it has exists. The range of the year is apart.
    private static bool IsReadable(WishPeriod period) =>
        period switch
        {
            { Season: null, Month: null } => period.Year is not null,
            { Season: { } season, Month: null } => Enum.IsDefined(season),
            { Season: null, Month: >= 1 and <= 12 } => true,
            _ => false,
        };

    // A number of days goes with that kind, and only with it.
    private static bool IsReadable(WishDuration duration) =>
        Enum.IsDefined(duration.Kind) && (duration.Kind == WishDurationKind.Days) == (duration.Days is not null);

    private static Result<WishTiming> Refuse(string field, string reason) =>
        Result.Failure<WishTiming>(TripsErrors.Invalid(field, reason));

    #endregion Private Methods
}
