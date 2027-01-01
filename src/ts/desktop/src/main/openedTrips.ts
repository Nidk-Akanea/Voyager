// The trips the user opened on this computer, the last one first, for the order of the home (spec
// docs/specs/projet-accueil.md, "L'affiche", rule 4). Kept by the main process, one file per server in its data folder:
// the session of a view keeps nothing. Only the identifiers of the trips, never a name.
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { errorCode } from './describeError';

/** Far more trips than a group has: a module of a plugin, in the same page, cannot fill the disk. */
const MAXIMUM_KEPT = 500;
const TRIP_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export interface OpenedTripsOptions {
  /** The file of the server; written only once a trip is opened. */
  readonly file: string;
  /** Never receives a path: it names the account of the user. */
  readonly log: { readonly warn: (message: string) => void };
}

export interface OpenedTrips {
  /** The last one opened first; empty when nothing is kept, or when it cannot be read. */
  readonly list: () => Promise<readonly string[]>;
  /** Puts a trip first; refused when it is not the identifier of a trip, as a page could send anything. */
  readonly markOpened: (tripId: unknown) => Promise<void>;
}

function isTripId(value: unknown): value is string {
  return typeof value === 'string' && TRIP_ID.test(value);
}

export function createOpenedTrips({ file, log }: OpenedTripsOptions): OpenedTrips {
  // One change after the other: two trips opened one after the other are both kept.
  let last: Promise<unknown> = Promise.resolve();

  const read = async (): Promise<readonly string[]> => {
    let text: string;
    try {
      text = await readFile(file, 'utf8');
    } catch (error) {
      // No file yet: the user opened nothing. Any other failure may pass (a file held by an antivirus).
      if (errorCode(error) === 'ENOENT') {
        return [];
      }
      throw error;
    }
    try {
      const kept: unknown = JSON.parse(text);
      return Array.isArray(kept) ? kept.filter(isTripId) : [];
    } catch {
      log.warn('The file of the trips opened on this computer is damaged: their order starts again.');
      return [];
    }
  };

  const write = async (tripIds: readonly string[]): Promise<void> => {
    await mkdir(dirname(file), { recursive: true });
    // Under another name first: an app closed in the middle leaves the former order, not half a file.
    const draft = `${file}.tmp`;
    try {
      await writeFile(draft, JSON.stringify(tripIds));
      await rename(draft, file);
    } finally {
      await rm(draft, { force: true });
    }
  };

  return {
    list: async () => {
      await last;
      try {
        return await read();
      } catch (error) {
        log.warn(`The trips opened on this computer could not be read (${errorCode(error)}).`);
        return [];
      }
    },
    markOpened: (tripId) => {
      if (!isTripId(tripId)) {
        return Promise.reject(new Error('What to mark as opened is not the identifier of a trip.'));
      }
      const change = last.then(async () => {
        try {
          // Not read for now: nothing is written either, which would lose the others.
          const others = (await read()).filter((other) => other !== tripId);
          await write([tripId, ...others].slice(0, MAXIMUM_KEPT));
        } catch (error) {
          // The trip opens all the same: only its place on the home is lost.
          log.warn(`The trips opened on this computer could not be kept (${errorCode(error)}).`);
        }
      });
      last = change;
      return change;
    },
  };
}
