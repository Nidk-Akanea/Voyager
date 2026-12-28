using NodaTime;

namespace Voyager.Core.Maps;

/// <summary>A tile of a map, as the provider gave it.</summary>
/// <param name="Content">The image, a PNG or a JPEG.</param>
/// <param name="KeepFor">
/// How long the device that asked for it may keep it; zero for not at all. The server never keeps it, nor gives it to
/// another member (ADR-0021, decision 8).
/// </param>
public sealed record MapTile(ReadOnlyMemory<byte> Content, Duration KeepFor);
