using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class WishOpinionTests
{
    #region Public Methods

    [TestMethod]
    [DataRow(WishOpinionLevel.MustHave, 4)]
    [DataRow(WishOpinionLevel.LoveIt, 3)]
    [DataRow(WishOpinionLevel.FineByMe, 2)]
    [DataRow(WishOpinionLevel.YesBut, 1)]
    [DataRow(WishOpinionLevel.NotForMe, 0)]
    public void Create_EachLevel_HasItsPoints(WishOpinionLevel level, int points)
    {
        var member = UserId.New();

        var opinion = WishOpinion.Create(member, level, "Not in the morning").ShouldSucceed();

        opinion.MemberId.Should().Be(member);
        opinion.Level.Should().Be(level);
        opinion.Points.Should().Be(points);
        opinion.Comment.Should().Be("Not in the morning");
    }

    [TestMethod]
    [DataRow(null)]
    [DataRow("")]
    [DataRow("  \u200B ")]
    public void Create_YesButWithoutCondition_IsRefused(string? comment)
    {
        WishOpinion.Create(UserId.New(), WishOpinionLevel.YesBut, comment)
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.COMMENT_FIELD, TripsErrors.REQUIRED));
    }

    [TestMethod]
    [DataRow(WishOpinionLevel.MustHave)]
    [DataRow(WishOpinionLevel.LoveIt)]
    [DataRow(WishOpinionLevel.FineByMe)]
    [DataRow(WishOpinionLevel.NotForMe)]
    public void Create_AnotherLevelWithBlankComment_HasNoComment(WishOpinionLevel level)
    {
        WishOpinion.Create(UserId.New(), level, "  ").ShouldSucceed().Comment.Should().BeNull();
    }

    [TestMethod]
    public void Create_CommentWithSpacesAndControls_IsCleanedOnOneLine()
    {
        WishOpinion.Create(UserId.New(), WishOpinionLevel.YesBut, "  Not in\n the morning\u202E ")
            .ShouldSucceed().Comment.Should().Be("Not in the morning");
    }

    [TestMethod]
    public void Create_CommentOf200Characters_IsKeptAndOf201_IsRefused()
    {
        WishOpinion.Create(UserId.New(), WishOpinionLevel.LoveIt, new string('a', 200)).ShouldSucceed();
        WishOpinion.Create(UserId.New(), WishOpinionLevel.LoveIt, new string('a', 201))
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.COMMENT_FIELD, TripsErrors.TOO_LONG));
    }

    [TestMethod]
    public void Create_LevelThatDoesNotExist_IsRefused()
    {
        WishOpinion.Create(UserId.New(), (WishOpinionLevel)42, null)
            .ShouldFailWith(TripsErrors.Invalid(TripsErrors.OPINION_FIELD, TripsErrors.MALFORMED));
    }

    #endregion Public Methods
}
