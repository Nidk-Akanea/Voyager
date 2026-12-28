// The map itself, drawn by MapLibre (ADR-0006, ADR-0021). The only file that loads it: MapView loads this one when a map
// opens, and the tests, which have no WebGL, replace it.
import { useLocalization } from '@fluent/react';
import * as mapLibrary from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Layer, Map, Marker, NavigationControl, Source, type MapRef } from 'react-map-gl/maplibre';

import { MapStyle } from '@voyager/grpc-client';

import type { MapPoint } from './mapPoint';
import type { LoadTile } from './mapTiles';
import type { MapTarget, ShownView } from './shownMap';

// A file of the app: the policy of the page allows no worker made on the fly.
mapLibrary.setWorkerUrl(new URL(workerUrl, document.baseURI).href);

// The server gives tiles of this size.
const TILE_SIZE = 512;
const MAXIMUM_ZOOM = 20;
const WORLD = { longitude: 0, latitude: 20, zoom: 1 };
/** A village and what is around it. */
const POINT_ZOOM = 12;
const BOUNDS_OPTIONS = { padding: 56, maxZoom: 14 };
// Nothing but the tiles: no font, no icon, nothing to load from elsewhere.
const EMPTY_STYLE: mapLibrary.StyleSpecification = { version: 8, sources: {}, layers: [] };

let canvasCount = 0;

export interface CanvasMarker {
  readonly id: string;
  readonly point: MapPoint;
  /** What the marker looks like: its tip, at the bottom, is on the point. */
  readonly pin: ReactNode;
}

export interface MapCanvasProps {
  readonly loadTile: LoadTile;
  readonly style: MapStyle;
  /** Changes to ask again for the tiles that failed. */
  readonly attempt: number;
  readonly markers: readonly CanvasMarker[];
  /** What the map opens on; the world without it. */
  readonly start: MapTarget | undefined;
  /** Where the map goes each time this is another object. */
  readonly goTo: MapTarget | undefined;
  readonly onPoint: ((point: MapPoint) => void) | undefined;
  readonly onView: (view: ShownView) => void;
  /** A tile did not come, or this computer cannot draw the map. */
  readonly onFailure: (error: unknown) => void;
}

function toLngLatBounds({ bounds }: Extract<MapTarget, { bounds: unknown }>): mapLibrary.LngLatBoundsLike {
  return [
    [bounds.west, bounds.south],
    [bounds.east, bounds.north],
  ];
}

function startOf(target: MapTarget | undefined) {
  if (target === undefined) {
    return WORLD;
  }
  return 'bounds' in target
    ? { bounds: toLngLatBounds(target), fitBoundsOptions: BOUNDS_OPTIONS }
    : { longitude: target.point.longitude, latitude: target.point.latitude, zoom: POINT_ZOOM };
}

export function MapCanvas({
  loadTile,
  style,
  attempt,
  markers,
  start,
  goTo,
  onPoint,
  onView,
  onFailure,
}: MapCanvasProps) {
  const { l10n } = useLocalization();
  const map = useRef<MapRef>(null);
  // MapLibre knows the protocols by their name, for the whole page: each map has its own.
  const [protocol] = useState(() => {
    canvasCount += 1;
    return `voyager-map-${String(canvasCount)}`;
  });
  // The protocol stays the same when what loads the tiles changes.
  const latestLoadTile = useRef(loadTile);
  useEffect(() => {
    latestLoadTile.current = loadTile;
  });

  useEffect(() => {
    // <protocol>://<style>/<attempt>/<zoom>/<column>/<row>
    mapLibrary.addProtocol(protocol, async ({ url }, { signal }) => {
      const [tileStyle, , ...address] = url.slice(`${protocol}://`.length).split('/');
      const [zoom = 0, column = 0, row = 0] = address.map(Number);
      const styleOfTile = tileStyle === String(MapStyle.SATELLITE) ? MapStyle.SATELLITE : MapStyle.STREETS;
      return { data: await latestLoadTile.current({ style: styleOfTile, zoom, column, row }, signal) };
    });
    return () => {
      mapLibrary.removeProtocol(protocol);
    };
  }, [protocol]);

  useEffect(() => {
    if (goTo === undefined) {
      return;
    }
    if ('bounds' in goTo) {
      map.current?.fitBounds(toLngLatBounds(goTo), BOUNDS_OPTIONS);
    } else {
      const { longitude, latitude } = goTo.point;
      map.current?.flyTo({ center: [longitude, latitude], zoom: Math.max(map.current.getZoom(), POINT_ZOOM) });
    }
  }, [goTo]);

  const showView = useCallback(
    (target: mapLibrary.Map) => {
      const bounds = target.getBounds();
      onView({
        bounds: { south: bounds.getSouth(), west: bounds.getWest(), north: bounds.getNorth(), east: bounds.getEast() },
        zoom: target.getZoom(),
      });
    },
    [onView],
  );

  const source = `${String(style)}/${String(attempt)}`;
  return (
    <Map
      ref={map}
      mapLib={mapLibrary}
      initialViewState={startOf(goTo ?? start)}
      mapStyle={EMPTY_STYLE}
      maxZoom={MAXIMUM_ZOOM}
      // Seen from above, the north at the top.
      maxPitch={0}
      dragRotate={false}
      touchPitch={false}
      // The copyright is under the map, always in sight (MapView).
      attributionControl={false}
      cursor={onPoint === undefined ? undefined : 'crosshair'}
      locale={{
        'Map.Title': l10n.getString('maps-title'),
        'Marker.Title': l10n.getString('maps-marker'),
        'NavigationControl.ZoomIn': l10n.getString('maps-zoom-in'),
        'NavigationControl.ZoomOut': l10n.getString('maps-zoom-out'),
      }}
      onLoad={(event) => {
        event.target.touchZoomRotate.disableRotation();
        event.target.keyboard.disableRotation();
        showView(event.target);
      }}
      onMoveEnd={(event) => {
        showView(event.target);
      }}
      onError={(event) => {
        // Never to the console, where MapLibre writes it otherwise: a tile says where the group looks.
        onFailure(event.error);
      }}
      onClick={(event) => {
        // The markers are over the map: a click on one is not a click on the point behind it.
        if (event.originalEvent.target !== event.target.getCanvas()) {
          return;
        }
        // The world repeats itself to the east and to the west.
        const { lat, lng } = event.lngLat.wrap();
        onPoint?.({ latitude: lat, longitude: lng });
      }}
    >
      <NavigationControl showCompass={false} />
      <Source
        key={source}
        id={source}
        type="raster"
        tiles={[`${protocol}://${source}/{z}/{x}/{y}`]}
        tileSize={TILE_SIZE}
        maxzoom={MAXIMUM_ZOOM}
      >
        <Layer id={source} type="raster" />
      </Source>
      {markers.map(({ id, point, pin }) => (
        <Marker
          key={id}
          longitude={point.longitude}
          latitude={point.latitude}
          anchor="bottom"
          // The point the user gives is also moved by dragging it.
          draggable={onPoint !== undefined}
          onDragEnd={(event) => {
            const { lat, lng } = event.lngLat.wrap();
            onPoint?.({ latitude: lat, longitude: lng });
          }}
        >
          {pin}
        </Marker>
      ))}
    </Map>
  );
}
