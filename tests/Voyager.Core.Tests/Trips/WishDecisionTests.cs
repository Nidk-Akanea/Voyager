using AwesomeAssertions;

using NodaTime;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

/// <summary>Whether a wish is ready to be selected, and which changes of status must be confirmed.</summary>
[TestClass]
public sealed class WishDecisionTests
{
    #region Fields

    private static readonly Instant _now = Instant.FromUtc(2026, 12, 27, 9, 0);
    private static readonly UserId _me = UserId.New();
    private static readonly WishAgreement _reached = new(3, 5, 60);
    private static readonly WishAgreement _notReached = new(2, 5, 60);

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public void IsReadyToSelect_NothingMissing_IsReadyAndSelectedWithoutConfirmation()
    {
        var wish = NewWish();

        wish.IsReadyToSelect(_reached).Should().BeTrue();
        wish.DecideStatus(WishStatus.Selected, _reached, confirmed: false).ShouldSucceed().Should().Be(WishStatus.Selected);
    }

    [TestMethod]
    public void DecideStatus_SelectWithoutEnoughAgreement_MustBeConfirmed() => ShouldAskBeforeSelecting(NewWish(), _notReached);

    [TestMethod]
    public void DecideStatus_SelectAWishWithoutType_MustBeConfirmed() =>
        ShouldAskBeforeSelecting(NewWish(kind: WishKind.Unclassified), _reached);

    [TestMethod]
    public void DecideStatus_SelectWithAnOpenQuestion_MustBeConfirmed()
    {
        var question = WishQuestion.Create(WishQuestionId.New(), _me, _now, "Open in August?").Value;

        ShouldAskBeforeSelecting(NewWish(questions: [question]), _reached);
        NewWish(questions: [question.Close("Yes").Value]).IsReadyToSelect(_reached).Should().BeTrue();
    }

    [TestMethod]
    public void DecideStatus_SelectWithACondition_MustBeConfirmed() =>
        ShouldAskBeforeSelecting(NewWish(level: WishOpinionLevel.YesBut), _reached);

    [TestMethod]
    [DataRow(WishStatus.New)]
    [DataRow(WishStatus.Selected)]
    [DataRow(WishStatus.Rejected)]
    public void IsReadyToSelect_WishTheGroupDoesNotWorkOn_IsNot(WishStatus status)
    {
        NewWish(status).IsReadyToSelect(_reached).Should().BeFalse();
    }

    [TestMethod]
    [DataRow(WishOpinionLevel.NotForMe, false, false, DisplayName = "one does not want it: no question")]
    [DataRow(WishOpinionLevel.LoveIt, false, false, DisplayName = "not enough members agree")]
    [DataRow(WishOpinionLevel.MustHave, false, true, DisplayName = "someone cannot do without it")]
    [DataRow(WishOpinionLevel.LoveIt, true, true, DisplayName = "enough members agree")]
    [DataRow(WishOpinionLevel.MustHave, true, true, DisplayName = "both")]
    public void DecideStatus_Reject_MustBeConfirmedForAMustHaveOrAnAgreement(WishOpinionLevel level, bool isReached, bool asks)
    {
        var wish = NewWish(level: level);
        var agreement = isReached ? _reached : _notReached;

        var decided = wish.DecideStatus(WishStatus.Rejected, agreement, confirmed: false);

        if (asks)
        {
            decided.ShouldFailWith(TripsErrors.RejectionNotConfirmed);
        }
        else
        {
            decided.ShouldSucceed().Should().Be(WishStatus.Rejected);
        }

        wish.DecideStatus(WishStatus.Rejected, agreement, confirmed: true).ShouldSucceed().Should().Be(WishStatus.Rejected);
    }

    [TestMethod]
    [DataRow(WishStatus.New, WishStatus.Selected)]
    [DataRow(WishStatus.New, WishStatus.Rejected)]
    [DataRow(WishStatus.ToWorkOn, WishStatus.New)]
    [DataRow(WishStatus.Selected, WishStatus.Rejected)]
    [DataRow(WishStatus.Rejected, WishStatus.Selected)]
    public void DecideStatus_OffThePath_IsRefusedEvenConfirmed(WishStatus from, WishStatus to)
    {
        var wish = NewWish(from, level: WishOpinionLevel.MustHave);

        wish.DecideStatus(to, _reached, confirmed: false).ShouldFailWith(TripsErrors.StatusChangeNotAllowed);
        wish.DecideStatus(to, _reached, confirmed: true).ShouldFailWith(TripsErrors.StatusChangeNotAllowed);
    }

    [TestMethod]
    [DataRow(WishStatus.New, WishStatus.ToWorkOn)]
    [DataRow(WishStatus.Selected, WishStatus.ToWorkOn)]
    [DataRow(WishStatus.Rejected, WishStatus.ToWorkOn)]
    [DataRow(WishStatus.Selected, WishStatus.Selected)]
    [DataRow(WishStatus.Rejected, WishStatus.Rejected)]
    public void DecideStatus_BackToWorkOrTheSame_IsNeverConfirmed(WishStatus from, WishStatus to)
    {
        NewWish(from, level: WishOpinionLevel.MustHave).DecideStatus(to, _notReached, confirmed: false)
            .ShouldSucceed().Should().Be(to);
    }

    #endregion Public Methods

    #region Private Methods

    private static Wish NewWish(
        WishStatus status = WishStatus.ToWorkOn,
        WishKind kind = WishKind.Activity,
        WishOpinionLevel level = WishOpinionLevel.LoveIt,
        params WishQuestion[] questions) =>
        Wish.Restore(
            WishId.New(),
            TripId.New(),
            _me,
            _now,
            new WishDetails("Kayak", null, kind),
            destinationId: null,
            position: null,
            WishLinks.None,
            new WishStanding(status, [WishOpinion.Restore(_me, level, "Not in the morning")], questions));

    private static void ShouldAskBeforeSelecting(Wish wish, WishAgreement agreement)
    {
        wish.IsReadyToSelect(agreement).Should().BeFalse();
        wish.DecideStatus(WishStatus.Selected, agreement, confirmed: false).ShouldFailWith(TripsErrors.SelectionNotConfirmed);
        wish.DecideStatus(WishStatus.Selected, agreement, confirmed: true).ShouldSucceed().Should().Be(WishStatus.Selected);
    }

    #endregion Private Methods
}
