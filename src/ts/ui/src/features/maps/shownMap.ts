// What a map shows, and whom to name on it then.
import type { FoundPlace, MapArea, MapNotice, MapStyle } from '@voyager/grpc-client';

import type { MapPoint } from './mapPoint';

/** The part of the world on the screen, in degrees; its east may be over 180 when it crosses the antimeridian. */
export interface MapBounds {
  readonly south: number;
  readonly west: number;
  readonly north: number;
  readonly east: number;
}

export interface ShownView {
  readonly bounds: MapBounds;
  readonly zoom: number;
}

/** Where to bring the map: around a point, or on a whole area. */
export type MapTarget = { readonly point: MapPoint } | { readonly bounds: MapBounds };

const FULL_TURN = 360;

function boundsOfArea({ southWest, northEast }: MapArea): MapBounds | undefined {
  if (southWest === undefined || northEast === undefined) {
    return undefined;
  }
  const crossesAntimeridian = southWest.longitude > northEast.longitude;
  return {
    south: southWest.latitude,
    west: southWest.longitude,
    north: northEast.latitude,
    east: northEast.longitude + (crossesAntimeridian ? FULL_TURN : 0),
  };
}

/** The map that shows all these points; undefined without any. */
export function targetOfPoints(points: readonly MapPoint[]): MapTarget | undefined {
  const [first] = points;
  if (first === undefined) {
    return undefined;
  }
  if (points.length === 1) {
    return { point: first };
  }
  const latitudes = points.map(({ latitude }) => latitude);
  // The narrowest map: two islands on either side of the antimeridian are near each other.
  const spans = points.map(({ longitude: west }) => ({
    west,
    width: Math.max(...points.map(({ longitude }) => eastward(west, longitude))),
  }));
  const { west, width } = spans.reduce((best, span) => (span.width < best.width ? span : best));
  return {
    bounds: { south: Math.min(...latitudes), west, north: Math.max(...latitudes), east: west + width },
  };
}

/** The map that shows a place a search found; undefined when the server did not say where it is. */
export function targetOfPlace({ area, point }: FoundPlace): MapTarget | undefined {
  const bounds = area === undefined ? undefined : boundsOfArea(area);
  if (bounds !== undefined) {
    return { bounds };
  }
  return point === undefined ? undefined : { point };
}

/** How far to the east of one meridian another one is, from 0 to 360. */
function eastward(from: number, to: number): number {
  return (((to - from) % FULL_TURN) + FULL_TURN) % FULL_TURN;
}

function overlap(one: MapBounds, other: MapBounds): boolean {
  return (
    one.south <= other.north &&
    other.south <= one.north &&
    (eastward(one.west, other.west) <= one.east - one.west || eastward(other.west, one.west) <= other.east - other.west)
  );
}

/** Whom to name, besides the provider, on what the map shows; each once. One without any area is named everywhere. */
export function noticesOf(notices: readonly MapNotice[], style: MapStyle, view: ShownView): readonly string[] {
  // The zoom of the tiles shown.
  const zoom = Math.round(view.zoom);
  const shown = notices.filter(
    (notice) =>
      notice.style === style &&
      notice.minimumZoom <= zoom &&
      zoom <= notice.maximumZoom &&
      (notice.areas.length === 0 ||
        notice.areas.some((area) => {
          const bounds = boundsOfArea(area);
          return bounds !== undefined && overlap(bounds, view.bounds);
        })),
  );
  return [...new Set(shown.map(({ label }) => label))];
}
