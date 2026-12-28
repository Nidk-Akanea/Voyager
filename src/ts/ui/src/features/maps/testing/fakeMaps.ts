// The map service of the fake group server (maps.proto), and the names and the places it gives: made up, none comes from
// a real provider (ADR-0021).
import { create } from '@bufbuild/protobuf';
import { vi } from 'vitest';

import {
  type ConnectError,
  FoundPlaceSchema,
  type FoundPlace,
  GetMapResponseSchema,
  GetMapTileResponseSchema,
  MapStyle,
} from '@voyager/grpc-client';

export const TERMS_ADDRESS = 'https://maps.example.org/terms';

export interface FakeMaps {
  /** Why there is no map, until the test says otherwise. */
  failure?: ConnectError;
  /** Why the searches fail. */
  searchFailure?: ConnectError;
  /** What a search finds, whatever is searched. */
  places: FoundPlace[];
  readonly service: ReturnType<typeof createService>;
}

/** A place the search finds, with its point only unless the test says otherwise. */
export function placeAt(label: string, latitude: number, longitude: number): FoundPlace {
  return create(FoundPlaceSchema, { label, point: { latitude, longitude } });
}

function createService(maps: Pick<FakeMaps, 'failure' | 'searchFailure' | 'places'>) {
  return {
    getMap: vi.fn(() =>
      maps.failure === undefined
        ? Promise.resolve(
            create(GetMapResponseSchema, {
              copyright: '© Map Provider',
              termsAddress: TERMS_ADDRESS,
              notices: [{ label: 'Survey A', style: MapStyle.STREETS, minimumZoom: 0, maximumZoom: 20 }],
            }),
          )
        : Promise.reject(maps.failure),
    ),
    getMapTile: vi.fn(() => Promise.resolve(create(GetMapTileResponseSchema, { content: new Uint8Array([1]) }))),
    searchPlaces: vi.fn<(request: { text: string; language: string }) => Promise<{ places: FoundPlace[] }>>(() =>
      maps.searchFailure === undefined ? Promise.resolve({ places: maps.places }) : Promise.reject(maps.searchFailure),
    ),
  };
}

export function fakeMaps(): FakeMaps {
  const maps: Pick<FakeMaps, 'failure' | 'searchFailure' | 'places'> = { places: [] };
  return Object.assign(maps, { service: createService(maps) });
}
