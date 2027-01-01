using AwesomeAssertions;

using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;

namespace Voyager.Core.Tests.Trips;

[TestClass]
public sealed class ReadValueTests
{
    #region Public Methods

    [TestMethod]
    [DataRow("before", "mine", "before", "mine", DisplayName = "no one else changed it")]
    [DataRow("theirs", "before", "before", "theirs", DisplayName = "the caller left it alone")]
    [DataRow("mine", "mine", "before", "mine", DisplayName = "both want the same, or the change is sent again")]
    [DataRow(null, "mine", null, "mine", DisplayName = "given for the first time")]
    [DataRow("before", null, "before", null, DisplayName = "removed")]
    [DataRow("theirs", "mine", "before", null, true, DisplayName = "another member changed it")]
    [DataRow(null, "mine", "before", null, true, DisplayName = "another member removed it")]
    [DataRow("theirs", null, "before", null, true, DisplayName = "changed while the caller removes it")]
    public void Merge_ByWhatWasRead(
        string? present,
        string? wanted,
        string? read,
        string? expected,
        bool isRefused = false)
    {
        var result = ReadValue.Merge(present, wanted, new ReadValue<string?>(read), TripsErrors.CaptionChanged);

        if (isRefused)
        {
            result.ShouldFailWith(TripsErrors.CaptionChanged);
        }
        else
        {
            result.ShouldSucceed().Should().Be(expected);
        }
    }

    [TestMethod]
    public void Merge_WithoutWhatWasRead_ReplacesWhateverIsThere() =>
        ReadValue.Merge<string?>("theirs", "mine", read: null, TripsErrors.CaptionChanged).ShouldSucceed().Should().Be("mine");

    [TestMethod]
    public void ToString_SaysNothingOfWhatWasRead() =>
        $"{new ReadValue<string>("The beach")}, {new WishLinkText("https://example.org", "Prices")}"
            .Should().Be("ReadValue, WishLinkText");

    #endregion Public Methods
}
