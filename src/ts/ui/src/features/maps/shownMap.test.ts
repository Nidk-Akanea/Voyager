import { create } from '@bufbuild/protobuf';
import { describe, expect, it } from 'vitest';

import { FoundPlaceSchema, MapNoticeSchema, MapStyle } from '@voyager/grpc-client';

import { noticesOf, targetOfPlace, targetOfPoints } from './shownMap';

const at = (latitude: number, longitude: number) => ({ latitude, longitude });

describe('targetOfPoints', () => {
  it('shows nothing without a point, and one point alone', () => {
    expect(targetOfPoints([])).toBeUndefined();
    expect(targetOfPoints([at(0, 0)])).toEqual({ point: at(0, 0) });
  });

  it('shows all the points', () => {
    expect(targetOfPoints([at(47, -2), at(45, 1), at(48, -5)])).toEqual({
      bounds: { south: 45, west: -5, north: 48, east: 1 },
    });
  });

  it('shows two islands on either side of the antimeridian near each other', () => {
    expect(targetOfPoints([at(-21, -175), at(-18, 178)])).toEqual({
      bounds: { south: -21, west: 178, north: -18, east: 185 },
    });
  });

  it('shows the same point given twice', () => {
    expect(targetOfPoints([at(10, 20), at(10, 20)])).toEqual({
      bounds: { south: 10, west: 20, north: 10, east: 20 },
    });
  });
});

describe('targetOfPlace', () => {
  it('shows the area of a place rather than its point, over the antimeridian too', () => {
    const area = { southWest: at(-20, 177), northEast: at(-16, -178) };
    expect(targetOfPlace(create(FoundPlaceSchema, { label: 'Islands', point: at(-18, 178), area }))).toEqual({
      bounds: { south: -20, west: 177, north: -16, east: 182 },
    });
    expect(targetOfPlace(create(FoundPlaceSchema, { label: 'Village', point: at(1, 2) }))).toEqual(
      expect.objectContaining({ point: expect.objectContaining(at(1, 2)) as unknown }),
    );
    expect(targetOfPlace(create(FoundPlaceSchema, { label: 'Nowhere' }))).toBeUndefined();
  });
});

describe('noticesOf', () => {
  const notice = (label: string, values: object = {}) =>
    create(MapNoticeSchema, { label, style: MapStyle.STREETS, minimumZoom: 0, maximumZoom: 20, ...values });
  const area = (south: number, west: number, north: number, east: number) => ({
    southWest: at(south, west),
    northEast: at(north, east),
  });
  const view = { bounds: { south: 45, west: -5, north: 49, east: 2 }, zoom: 6.4 };

  it('names those of the style, of the zoom and of the place shown, each once', () => {
    const notices = [
      notice('Everywhere'),
      notice('Everywhere'),
      notice('Here', { areas: [area(0, 100, 1, 101), area(40, 0, 46, 10)] }),
      notice('Elsewhere', { areas: [area(0, 100, 1, 101)] }),
      notice('Satellite', { style: MapStyle.SATELLITE }),
      notice('Closer', { minimumZoom: 7 }),
      notice('Farther', { maximumZoom: 5 }),
    ];
    expect(noticesOf(notices, MapStyle.STREETS, view)).toEqual(['Everywhere', 'Here']);
  });

  it('finds an area on a map moved around the world, or over the antimeridian', () => {
    const notices = [notice('Islands', { areas: [area(-20, 177, -16, -178)] })];
    const shown = (west: number, east: number) =>
      noticesOf(notices, MapStyle.STREETS, { bounds: { south: -30, west, north: 0, east }, zoom: 5 });
    expect(shown(-185, -170)).toEqual(['Islands']);
    expect(shown(170, 179)).toEqual(['Islands']);
    expect(shown(535, 540)).toEqual(['Islands']);
    expect(shown(-400, 400)).toEqual(['Islands']);
    expect(shown(-10, 10)).toEqual([]);
  });
});
