using System.Text.Json;
using System.Text.Json.Serialization;

using Voyager.Core.Shared;

namespace Voyager.Persistence.Trips;

/// <summary>
/// How a formatted text is kept in a JSONB column: <c>[{"kind":1,"runs":[{"text":"…","bold":true}]}]</c>. The names are
/// those of the rows already written, and a migration writes them too: they never change.
/// </summary>
internal static class FormattedTextJson
{
    #region Fields

    private static readonly JsonSerializerOptions _options = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingDefault,
    };

    #endregion Fields

    #region Public Methods

    public static FormattedText? Read(string? json) =>
        json is null
            ? null
            : FormattedText.Restore(JsonSerializer.Deserialize<Block[]>(json, _options)!.Select(block => new FormattedBlock(
                block.Kind,
                [.. block.Runs.Select(run => new FormattedRun(run.Text, run.Bold, run.Italic))])));

    public static string? Write(FormattedText? text) =>
        text is null
            ? null
            : JsonSerializer.Serialize(
                text.Blocks.Select(block => new Block(
                    block.Kind,
                    [.. block.Runs.Select(run => new Run(run.Text, run.IsBold, run.IsItalic))])),
                _options);

    #endregion Public Methods

    #region Types

    private sealed record Block(FormattedBlockKind Kind, Run[] Runs);

    private sealed record Run(string Text, bool Bold, bool Italic)
    {
        // Never the text, which may be personal.
        public override string ToString() => nameof(Run);
    }

    #endregion Types
}
