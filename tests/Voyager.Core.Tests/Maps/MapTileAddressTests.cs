using AwesomeAssertions;

using Voyager.Core.Maps;
using Voyager.Core.Tests.Support;

namespace Voyager.Core.Tests.Maps;

[TestClass]
public sealed class MapTileAddressTests
{
    [TestMethod]
    [DataRow(0, 0, 0, DisplayName = "the whole world")]
    [DataRow(1, 1, 1, DisplayName = "the last one of its zoom")]
    [DataRow(20, 1048575, 1048575, DisplayName = "the last one of all")]
    public void Create_TileThatExists_KeepsIt(int zoom, int column, int row)
    {
        var address = MapTileAddress.Create(MapStyle.Satellite, zoom, column, row).ShouldSucceed();

        (address.Style, address.Zoom, address.Column, address.Row).Should().Be((MapStyle.Satellite, zoom, column, row));
        address.ToString().Should().Be(nameof(MapTileAddress));
    }

    [TestMethod]
    [DataRow(-1, 0, 0)]
    [DataRow(21, 0, 0)]
    [DataRow(1, 2, 0)]
    [DataRow(1, 0, 2)]
    [DataRow(1, -1, 0)]
    [DataRow(1, 0, -1)]
    public void Create_NoSuchTile_IsRefused(int zoom, int column, int row) =>
        MapTileAddress.Create(MapStyle.Streets, zoom, column, row).ShouldFailWith(MapsErrors.TileMalformed);

    [TestMethod]
    public void Create_NoSuchStyle_IsRefused() =>
        MapTileAddress.Create((MapStyle)9, 0, 0, 0).ShouldFailWith(MapsErrors.TileMalformed);
}
