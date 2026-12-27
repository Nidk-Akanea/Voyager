using AwesomeAssertions;

using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class WishAgreementTests
{
    #region Public Methods

    [TestMethod]
    [DataRow(2, 5, 60, false)]
    [DataRow(3, 5, 60, true)]
    [DataRow(3, 5, 80, false)]
    [DataRow(4, 5, 80, true)]
    [DataRow(2, 4, 60, false)]
    [DataRow(3, 4, 60, true)]
    [DataRow(1, 3, 33, true, DisplayName = "33.3 % is at least 33 %")]
    [DataRow(1, 3, 34, false, DisplayName = "33.3 % is not rounded up")]
    [DataRow(4, 5, 100, false)]
    [DataRow(5, 5, 100, true)]
    [DataRow(0, 5, 1, false)]
    [DataRow(1, 1, 60, true, DisplayName = "a trip prepared alone, with a favorable opinion")]
    [DataRow(0, 1, 60, false, DisplayName = "a trip prepared alone, without one")]
    [DataRow(0, 0, 60, false, DisplayName = "a group without members")]
    public void IsReached_WhenThePartOfThoseWhoAgreeIsAtLeastTheThreshold(int agreeing, int members, int threshold, bool expected)
    {
        new WishAgreement(agreeing, members, threshold).IsReached.Should().Be(expected);
    }

    #endregion Public Methods
}
