import { create } from '@bufbuild/protobuf';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GetMapTileResponseSchema, MapStyle, type GetMapTileResponse, type VoyagerClients } from '@voyager/grpc-client';

import { createTileLoader, type TileAddress } from './mapTiles';

const TILE: TileAddress = { style: MapStyle.STREETS, zoom: 5, column: 15, row: 11 };
const SIGNAL = new AbortController().signal;

/** A server whose tiles may be kept `seconds`. */
function serverOf(seconds: number) {
  const getMapTile = vi.fn<(tile: object, options: object) => Promise<GetMapTileResponse>>(() =>
    Promise.resolve(
      create(GetMapTileResponseSchema, { content: new Uint8Array([1, 2]), keepFor: { seconds: BigInt(seconds) } }),
    ),
  );
  return { getMapTile, clients: { maps: { getMapTile } } as unknown as VoyagerClients };
}

describe('createTileLoader', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks the server, in the language of the user, and gives up with the map', async () => {
    const { clients, getMapTile } = serverOf(0);
    expect(new Uint8Array(await createTileLoader(clients, 'fr')(TILE, SIGNAL))).toEqual(new Uint8Array([1, 2]));
    expect(getMapTile).toHaveBeenCalledWith({ ...TILE, language: 'fr' }, { signal: SIGNAL });
  });

  it('keeps a tile as long as the provider allows, even when the map takes the one it is given', async () => {
    const { clients, getMapTile } = serverOf(60);
    structuredClone(null, { transfer: [await createTileLoader(clients, 'fr')(TILE, SIGNAL)] });

    vi.advanceTimersByTime(59_000);
    const again = await createTileLoader(clients, 'fr')(TILE, SIGNAL);
    expect(new Uint8Array(again)).toEqual(new Uint8Array([1, 2]));
    expect(getMapTile).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1000);
    await createTileLoader(clients, 'fr')(TILE, SIGNAL);
    expect(getMapTile).toHaveBeenCalledTimes(2);
  });

  it('keeps none the provider does not allow to keep, such as a satellite image', async () => {
    const { clients, getMapTile } = serverOf(0);
    const load = createTileLoader(clients, 'fr');
    await load(TILE, SIGNAL);
    await load(TILE, SIGNAL);
    expect(getMapTile).toHaveBeenCalledTimes(2);
  });

  it('tells apart the servers, the languages and the styles', async () => {
    const one = serverOf(60);
    const other = serverOf(60);
    await createTileLoader(one.clients, 'fr')(TILE, SIGNAL);
    await createTileLoader(one.clients, 'en')(TILE, SIGNAL);
    await createTileLoader(one.clients, 'fr')({ ...TILE, style: MapStyle.SATELLITE }, SIGNAL);
    await createTileLoader(other.clients, 'fr')(TILE, SIGNAL);
    expect(one.getMapTile).toHaveBeenCalledTimes(3);
    expect(other.getMapTile).toHaveBeenCalledTimes(1);
  });

  it('forgets the tile unused for the longest when it holds too many', async () => {
    const { clients, getMapTile } = serverOf(60);
    const load = createTileLoader(clients, 'fr');
    for (let column = 0; column < 200; column++) {
      await load({ ...TILE, zoom: 10, column }, SIGNAL);
    }
    await load({ ...TILE, zoom: 10, column: 0 }, SIGNAL);
    await load({ ...TILE, zoom: 10, column: 200 }, SIGNAL);
    expect(getMapTile).toHaveBeenCalledTimes(201);

    await load({ ...TILE, zoom: 10, column: 0 }, SIGNAL);
    expect(getMapTile).toHaveBeenCalledTimes(201);
    await load({ ...TILE, zoom: 10, column: 1 }, SIGNAL);
    expect(getMapTile).toHaveBeenCalledTimes(202);
  });
});
