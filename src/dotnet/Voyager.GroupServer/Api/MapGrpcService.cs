using Google.Protobuf;

using Grpc.Core;

using Voyager.Contracts.Maps.V1;
using Voyager.Core.Maps.UseCases;

using CoreFoundPlace = Voyager.Core.Maps.FoundPlace;
using CoreMapNotice = Voyager.Core.Maps.MapNotice;
using CoreMapsErrors = Voyager.Core.Maps.MapsErrors;
using CoreMapStyle = Voyager.Core.Maps.MapStyle;
using ProtoDuration = Google.Protobuf.WellKnownTypes.Duration;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The maps (proto/voyager/maps/v1/maps.proto): each method runs a use case of the core and turns its refusal into a gRPC
/// status. It logs nothing of its own: where someone looks and what they search are personal data.
/// </summary>
/// <param name="getMap">Opens a map.</param>
/// <param name="getMapTile">Gives a tile.</param>
/// <param name="searchPlaces">Searches places.</param>
public sealed class MapGrpcService(GetMap getMap, GetMapTile getMapTile, SearchPlaces searchPlaces)
    : MapService.MapServiceBase
{
    #region Public Methods

    /// <inheritdoc />
    public override async Task<GetMapResponse> GetMap(GetMapRequest request, ServerCallContext context)
    {
        var map = Refusal.ValueOrThrow(await getMap.ExecuteAsync(context.CancellationToken));
        return new GetMapResponse
        {
            Copyright = map.Copyright,
            TermsAddress = map.TermsAddress,
            Notices = { map.Notices.Select(ToMessage) },
        };
    }

    /// <inheritdoc />
    public override async Task<GetMapTileResponse> GetMapTile(GetMapTileRequest request, ServerCallContext context)
    {
        var query = new GetMapTile.Query(ToCore(request.Style), request.Zoom, request.Column, request.Row, request.Language);
        var tile = Refusal.ValueOrThrow(await getMapTile.ExecuteAsync(query, context.CancellationToken));
        return new GetMapTileResponse
        {
            Content = UnsafeByteOperations.UnsafeWrap(tile.Content),
            KeepFor = ProtoDuration.FromTimeSpan(tile.KeepFor.ToTimeSpan()),
        };
    }

    /// <inheritdoc />
    public override async Task<SearchPlacesResponse> SearchPlaces(SearchPlacesRequest request, ServerCallContext context)
    {
        var query = new SearchPlaces.Query(request.Text, request.Language);
        var places = Refusal.ValueOrThrow(await searchPlaces.ExecuteAsync(query, context.CancellationToken));
        return new SearchPlacesResponse { Places = { places.Select(ToMessage) } };
    }

    #endregion Public Methods

    #region Private Methods

    private static CoreMapStyle ToCore(MapStyle style) => style switch
    {
        MapStyle.Streets => CoreMapStyle.Streets,
        MapStyle.Satellite => CoreMapStyle.Satellite,
        _ => throw Refusal.From(CoreMapsErrors.TileMalformed),
    };

    private static FoundPlace ToMessage(CoreFoundPlace place) => new()
    {
        Label = place.Label,
        Point = GeoMessages.ToMessage(place.Point),
        Area = place.Area is { } area ? GeoMessages.ToMessage(area) : null,
    };

    private static MapNotice ToMessage(CoreMapNotice notice) => new()
    {
        Label = notice.Label,
        Style = notice.Style switch
        {
            CoreMapStyle.Streets => MapStyle.Streets,
            CoreMapStyle.Satellite => MapStyle.Satellite,
            _ => throw new ArgumentOutOfRangeException(nameof(notice), notice.Style, "A style of map has no message."),
        },
        MinimumZoom = notice.MinimumZoom,
        MaximumZoom = notice.MaximumZoom,
        Areas = { notice.Areas.Select(GeoMessages.ToMessage) },
    };

    #endregion Private Methods
}
