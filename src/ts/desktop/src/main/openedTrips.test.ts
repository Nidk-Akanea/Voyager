import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createOpenedTrips } from './openedTrips';

const tripId = (number: number) => `0190a0a0-0000-7000-8000-${String(number).padStart(12, '0')}`;
const [FIRST, SECOND, THIRD] = [tripId(1), tripId(2), tripId(3)];

describe('createOpenedTrips', () => {
  let root: string;
  let file: string;
  const log = { warn: vi.fn<(message: string) => void>() };
  /** The app, started again on the same files. */
  const start = () => createOpenedTrips({ file, log });

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'voyager-opened-'));
    file = join(root, 'family', 'opened-trips.json');
    log.warn.mockReset();
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('is empty, without a warning, before any trip is opened', async () => {
    expect(await start().list()).toEqual([]);
    expect(log.warn).not.toHaveBeenCalled();
  });

  it('keeps the last one opened first, once each, from one start of the app to the next', async () => {
    const opened = start();
    for (const id of [FIRST, SECOND, THIRD, SECOND]) {
      await opened.markOpened(id);
    }

    expect(await opened.list()).toEqual([SECOND, THIRD, FIRST]);
    expect(await start().list()).toEqual([SECOND, THIRD, FIRST]);
  });

  it('keeps every trip opened at the same time, and leaves no other file', async () => {
    const opened = start();

    await Promise.all([opened.markOpened(FIRST), opened.markOpened(SECOND)]);

    expect(await opened.list()).toEqual([SECOND, FIRST]);
    expect(await readdir(dirname(file))).toEqual(['opened-trips.json']);
  });

  it('refuses what is not the identifier of a trip, and keeps nothing of it', async () => {
    const opened = start();

    await expect(opened.markOpened('../servers')).rejects.toThrow('identifier');

    expect(await opened.list()).toEqual([]);
  });

  it('starts again from a file it cannot read, and says so without naming it', async () => {
    await start().markOpened(FIRST);
    await writeFile(file, '{ damaged');

    expect(await start().list()).toEqual([]);
    expect(log.warn).toHaveBeenCalledOnce();
    expect(log.warn.mock.calls[0]?.[0]).not.toContain(root);

    await start().markOpened(SECOND);
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual([SECOND]);
  });

  it('warns and writes nothing while the file cannot be read', async () => {
    // A folder in its place: reading fails, as it does while another program holds the file.
    await mkdir(file, { recursive: true });
    const opened = start();

    expect(await opened.list()).toEqual([]);
    await opened.markOpened(FIRST);

    expect(log.warn).toHaveBeenCalledTimes(2);
    expect(log.warn.mock.calls.flat().join()).not.toContain(root);
    expect(await readdir(dirname(file))).toEqual(['opened-trips.json']);
  });

  it('leaves out of a file what is not the identifier of a trip', async () => {
    await start().markOpened(FIRST);
    await writeFile(file, JSON.stringify([SECOND, 3, 'name', FIRST]));

    expect(await start().list()).toEqual([SECOND, FIRST]);
  });

  it('does not fail when the order cannot be kept', async () => {
    // A file where the folder should be.
    await writeFile(join(root, 'family'), '');

    await expect(start().markOpened(FIRST)).resolves.toBeUndefined();

    expect(log.warn).toHaveBeenCalled();
  });

  it('keeps a limited number of trips', async () => {
    await start().markOpened(tripId(0));
    await writeFile(file, JSON.stringify(Array.from({ length: 600 }, (_, index) => tripId(index + 1))));

    await start().markOpened(tripId(0));

    const kept = await start().list();
    expect(kept).toHaveLength(500);
    expect(kept[0]).toBe(tripId(0));
  });
});
