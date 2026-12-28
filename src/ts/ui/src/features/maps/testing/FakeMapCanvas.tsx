// Stands for the map in the tests, which have no WebGL: says what it was asked to show, and lets a test click on it.
import type { MapCanvasProps } from '../MapCanvas';
import { formatPoint, type MapPoint } from '../mapPoint';
import type { MapTarget } from '../shownMap';

/** Where a click on the fake map is. */
export const CLICKED_POINT: MapPoint = { latitude: 47.5622, longitude: -2.8371 };

function describe(target: MapTarget | undefined): string {
  if (target === undefined) {
    return 'nowhere';
  }
  return 'point' in target ? formatPoint(target.point) : Object.values(target.bounds).join(' ');
}

export function FakeMapCanvas({ style, markers, start, goTo, onPoint, onView, onFailure }: MapCanvasProps) {
  return (
    <div data-testid="map" data-style={style} data-start={describe(start)} data-go-to={describe(goTo)}>
      {markers.map(({ id, point, pin }) => (
        <div key={id} data-testid="marker" data-point={formatPoint(point)}>
          {pin}
        </div>
      ))}
      <button onClick={() => onPoint?.(CLICKED_POINT)}>Click on the map</button>
      <button
        onClick={() => {
          onView({ bounds: { south: 40, west: -5, north: 50, east: 5 }, zoom: 5 });
        }}
      >
        Move the map
      </button>
      <button
        onClick={() => {
          onFailure(new Error('A tile did not come.'));
        }}
      >
        Lose a tile
      </button>
    </div>
  );
}
