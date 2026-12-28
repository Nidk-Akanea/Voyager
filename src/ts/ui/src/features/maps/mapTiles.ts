// The tiles of the maps, asked from the group server (proto/voyager/maps/v1/maps.proto): the page never calls the provider.
// Each one costs a request in the volume of the month, so those the provider allows to keep are kept here, in memory, as
// long as it says (ADR-0021, decisions 7 and 8).
import type { MapStyle, VoyagerClients } from '@voyager/grpc-client';

/** Enough for several screens; a tile weighs up to a few hundred kilobytes. */
const MAXIMUM_KEPT_TILES = 200;

const MILLISECONDS = 1000;

export interface TileAddress {
  readonly style: MapStyle;
  readonly zoom: number;
  readonly column: number;
  readonly row: number;
}

export type LoadTile = (tile: TileAddress, signal: AbortSignal) => Promise<ArrayBuffer>;

interface KeptTile {
  readonly content: Uint8Array;
  /** In milliseconds since 1970. */
  readonly until: number;
}

// Those of one server are never shown for another. From the least to the most recently used.
const keptTiles = new WeakMap<VoyagerClients, Map<string, KeptTile>>();

function tilesOf(clients: VoyagerClients): Map<string, KeptTile> {
  const known = keptTiles.get(clients) ?? new Map<string, KeptTile>();
  keptTiles.set(clients, known);
  return known;
}

/** A copy: the map takes the one it is given. */
function copyOf(content: Uint8Array): ArrayBuffer {
  return new Uint8Array(content).buffer;
}

/** Gives the tiles of a server, with the names in a language. */
export function createTileLoader(clients: VoyagerClients, language: string): LoadTile {
  const kept = tilesOf(clients);
  return async (tile, signal) => {
    const key = [language, tile.style, tile.zoom, tile.column, tile.row].join('/');
    const known = kept.get(key);
    kept.delete(key);
    if (known !== undefined && known.until > Date.now()) {
      kept.set(key, known);
      return copyOf(known.content);
    }
    const { content, keepFor } = await clients.maps.getMapTile({ ...tile, language }, { signal });
    const keepForMs = Number(keepFor?.seconds ?? 0) * MILLISECONDS;
    if (keepForMs > 0) {
      kept.set(key, { content, until: Date.now() + keepForMs });
      const [oldest] = kept.keys();
      if (kept.size > MAXIMUM_KEPT_TILES && oldest !== undefined) {
        kept.delete(oldest);
      }
    }
    return copyOf(content);
  };
}
