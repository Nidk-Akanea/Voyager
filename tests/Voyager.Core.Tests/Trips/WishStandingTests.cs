using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class WishStandingTests
{
    #region Fields

    private static readonly UserId _me = UserId.New();
    private static readonly UserId _memberB = UserId.New();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public void Initial_IsNewWithoutOpinionsNorScore()
    {
        WishStanding.Initial.Status.Should().Be(WishStatus.New);
        WishStanding.Initial.Opinions.Should().BeEmpty();
        WishStanding.Initial.Score.Should().Be(0);
        WishStanding.Initial.IsMustHave.Should().BeFalse();
    }

    [TestMethod]
    public void Score_IsTheSumOfThePoints()
    {
        Standing(WishStatus.New, (_me, WishOpinionLevel.LoveIt), (_memberB, WishOpinionLevel.FineByMe)).Score.Should().Be(5);
    }

    [TestMethod]
    public void Opinions_OnlyNotForMe_ScoreZeroButAreThere()
    {
        var standing = Standing(WishStatus.New, (_me, WishOpinionLevel.NotForMe));

        standing.Score.Should().Be(0);
        standing.Opinions.Should().ContainSingle("a wish no one likes differs from a wish without opinions");
    }

    [TestMethod]
    public void Opinions_AreTheMostFavorableFirstWhateverTheOrderGiven()
    {
        var standing = Standing(WishStatus.New, (_me, WishOpinionLevel.YesBut), (_memberB, WishOpinionLevel.MustHave));

        standing.Opinions.Select(opinion => opinion.MemberId).Should().Equal(_memberB, _me);
    }

    [TestMethod]
    public void OpinionOf_GivesTheOneOfTheMemberOrNone()
    {
        var standing = Standing(WishStatus.New, (_memberB, WishOpinionLevel.LoveIt));

        standing.OpinionOf(_memberB)!.Level.Should().Be(WishOpinionLevel.LoveIt);
        standing.OpinionOf(_me).Should().BeNull();
    }

    [TestMethod]
    [DataRow(WishStatus.New, new[] { WishStatus.ToWorkOn })]
    [DataRow(WishStatus.ToWorkOn, new[] { WishStatus.Selected, WishStatus.Rejected })]
    [DataRow(WishStatus.Selected, new[] { WishStatus.ToWorkOn })]
    [DataRow(WishStatus.Rejected, new[] { WishStatus.ToWorkOn })]
    public void CanBecome_OnlyWhatFollowsOnThePathOrTheSame(WishStatus from, WishStatus[] next)
    {
        var standing = Standing(from);

        standing.NextStatuses.Should().Equal(next);
        Enum.GetValues<WishStatus>().Where(standing.CanBecome).Should().BeEquivalentTo([from, .. next]);
    }

    [TestMethod]
    [DataRow(WishStatus.ToWorkOn, WishStatus.Rejected, WishOpinionLevel.MustHave, true)]
    [DataRow(WishStatus.Rejected, WishStatus.Rejected, WishOpinionLevel.MustHave, false)]
    [DataRow(WishStatus.New, WishStatus.ToWorkOn, WishOpinionLevel.MustHave, false)]
    [DataRow(WishStatus.ToWorkOn, WishStatus.Selected, WishOpinionLevel.MustHave, false)]
    [DataRow(WishStatus.Rejected, WishStatus.ToWorkOn, WishOpinionLevel.MustHave, false)]
    [DataRow(WishStatus.ToWorkOn, WishStatus.Rejected, WishOpinionLevel.LoveIt, false)]
    public void NeedsConfirmation_OnlyToRejectAMustHave(WishStatus from, WishStatus to, WishOpinionLevel level, bool expected)
    {
        Standing(from, (_memberB, level)).NeedsConfirmation(to).Should().Be(expected);
    }

    #endregion Public Methods

    #region Private Methods

    private static WishStanding Standing(WishStatus status, params (UserId Member, WishOpinionLevel Level)[] opinions) =>
        new(status, opinions.Select(opinion => WishOpinion.Restore(opinion.Member, opinion.Level, comment: null)));

    #endregion Private Methods
}
