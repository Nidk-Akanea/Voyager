using CoreFormattedBlock = Voyager.Core.Shared.FormattedBlock;
using CoreFormattedBlockKind = Voyager.Core.Shared.FormattedBlockKind;
using CoreFormattedRun = Voyager.Core.Shared.FormattedRun;
using CoreFormattedText = Voyager.Core.Shared.FormattedText;
using WireFormattedBlock = Voyager.Contracts.Trips.V1.FormattedBlock;
using WireFormattedBlockKind = Voyager.Contracts.Trips.V1.FormattedBlockKind;
using WireFormattedRun = Voyager.Contracts.Trips.V1.FormattedRun;
using WireFormattedText = Voyager.Contracts.Trips.V1.FormattedText;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The formatted texts of the messages (proto/voyager/trips/v1/formatted_text.proto) and their counterparts in the core.
/// </summary>
internal static class FormattedTextMessages
{
    #region Public Methods

    /// <summary>What a member wrote.</summary>
    /// <param name="text">The message; null for nothing.</param>
    /// <returns>Its blocks, for the core to check: it refuses a kind the server does not know.</returns>
    public static IReadOnlyList<CoreFormattedBlock> ToCore(WireFormattedText? text) =>
        text is null
            ? []
            : [.. text.Blocks.Select(block => new CoreFormattedBlock(
                ToCore(block.Kind),
                [.. block.Runs.Select(run => new CoreFormattedRun(run.Text, run.Bold, run.Italic))]))];

    /// <summary>A formatted text.</summary>
    /// <param name="text">The text.</param>
    /// <returns>The message.</returns>
    public static WireFormattedText ToMessage(CoreFormattedText text) =>
        new() { Blocks = { text.Blocks.Select(ToMessage) } };

    #endregion Public Methods

    #region Private Methods

    private static CoreFormattedBlockKind ToCore(WireFormattedBlockKind kind) => kind switch
    {
        WireFormattedBlockKind.Paragraph => CoreFormattedBlockKind.Paragraph,
        WireFormattedBlockKind.BulletItem => CoreFormattedBlockKind.BulletItem,
        WireFormattedBlockKind.NumberedItem => CoreFormattedBlockKind.NumberedItem,
        // No kind of the core: it refuses the text.
        _ => default,
    };

    private static WireFormattedBlock ToMessage(CoreFormattedBlock block) => new()
    {
        Kind = block.Kind switch
        {
            CoreFormattedBlockKind.Paragraph => WireFormattedBlockKind.Paragraph,
            CoreFormattedBlockKind.BulletItem => WireFormattedBlockKind.BulletItem,
            CoreFormattedBlockKind.NumberedItem => WireFormattedBlockKind.NumberedItem,
            _ => throw new ArgumentOutOfRangeException(nameof(block), block.Kind, "A kind of block has no counterpart in the gRPC message."),
        },
        Runs = { block.Runs.Select(run => new WireFormattedRun { Text = run.Text, Bold = run.IsBold, Italic = run.IsItalic }) },
    };

    #endregion Private Methods
}
