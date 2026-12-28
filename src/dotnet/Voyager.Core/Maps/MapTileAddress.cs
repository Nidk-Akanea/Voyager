using Voyager.Core.Shared;

namespace Voyager.Core.Maps;

/// <summary>
/// Which tile of a map: the world is a square cut in two at each zoom, in columns from the west and rows from the north
/// (Web Mercator, the way all online maps count them).
/// </summary>
/// <remarks>Personal data: it says which place someone looks at. Its text writes none of it.</remarks>
public sealed record MapTileAddress
{
    #region Fields

    /// <summary>The closest zoom.</summary>
    public const int MAXIMUM_ZOOM = 20;

    #endregion Fields

    #region Private Constructors

    private MapTileAddress(MapStyle style, int zoom, int column, int row)
    {
        Style = style;
        Zoom = zoom;
        Column = column;
        Row = row;
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>The column, from 0 in the west.</summary>
    public int Column { get; }

    /// <summary>The row, from 0 in the north.</summary>
    public int Row { get; }

    /// <summary>What the map shows.</summary>
    public MapStyle Style { get; }

    /// <summary>The zoom, from 0 for the whole world in one tile.</summary>
    public int Zoom { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>Checks which tile is asked for.</summary>
    /// <param name="style">What the map shows.</param>
    /// <param name="zoom">The zoom.</param>
    /// <param name="column">The column.</param>
    /// <param name="row">The row.</param>
    /// <returns>The address, or why it is refused: there is no such tile.</returns>
    public static Result<MapTileAddress> Create(MapStyle style, int zoom, int column, int row)
    {
        var exists = Enum.IsDefined(style)
            && zoom is >= 0 and <= MAXIMUM_ZOOM
            && IsInside(column, zoom)
            && IsInside(row, zoom);
        return exists
            ? Result.Success(new MapTileAddress(style, zoom, column, row))
            : Result.Failure<MapTileAddress>(MapsErrors.TileMalformed);
    }

    /// <summary>The name of the type, and nothing of what it holds.</summary>
    /// <returns>The name of the type.</returns>
    public override string ToString() => nameof(MapTileAddress);

    #endregion Public Methods

    #region Private Methods

    private static bool IsInside(int index, int zoom) => index >= 0 && index < 1 << zoom;

    #endregion Private Methods
}
