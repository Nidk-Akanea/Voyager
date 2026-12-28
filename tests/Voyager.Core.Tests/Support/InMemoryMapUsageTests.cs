using Voyager.Core.Maps;
using Voyager.Core.Tests.Contracts;

namespace Voyager.Core.Tests.Support;

/// <summary>The fake keeps the promises of the port, like the real storage.</summary>
[TestClass]
public sealed class InMemoryMapUsageTests : MapUsageContract
{
    protected override IMapUsage Usage { get; } = new InMemoryMapUsage();
}
