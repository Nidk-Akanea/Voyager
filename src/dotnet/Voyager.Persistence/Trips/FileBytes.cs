using System.Runtime.InteropServices;

namespace Voyager.Persistence.Trips;

/// <summary>The bytes of a file, as PostgreSQL takes and gives them.</summary>
internal static class FileBytes
{
    #region Public Methods

    /// <summary>The array the bytes came in, without a copy when they fill it.</summary>
    /// <param name="content">The bytes of the file.</param>
    /// <returns>An array of these bytes and nothing else.</returns>
    public static byte[] ToArray(ReadOnlyMemory<byte> content) =>
        MemoryMarshal.TryGetArray(content, out var bytes)
        && bytes is { Array: { } array, Offset: 0 }
        && bytes.Count == array.Length
            ? array
            : content.ToArray();

    /// <summary>The bytes a query found.</summary>
    /// <param name="found">What it gave; null when there is no such file.</param>
    /// <returns>The bytes, or null: a null array would otherwise convert to an empty file.</returns>
    public static ReadOnlyMemory<byte>? ToMemory(byte[]? found) => found is null ? null : (ReadOnlyMemory<byte>?)found;

    #endregion Public Methods
}
