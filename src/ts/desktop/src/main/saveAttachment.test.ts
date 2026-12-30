import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Code, ConnectError } from '@voyager/grpc-client';

import {
  createAttachmentSaver,
  writeWholeFile,
  type AttachmentSaverOptions,
  type SavingRequest,
} from './saveAttachment';

const PDF = new TextEncoder().encode('%PDF-1.7 kayak');

function saver(values: Partial<AttachmentSaverOptions & SavingRequest> = {}) {
  const clock = { now: 1_000 };
  const options = {
    confirm: vi.fn<AttachmentSaverOptions['confirm']>().mockResolvedValue(true),
    askWhere: vi.fn<AttachmentSaverOptions['askWhere']>().mockResolvedValue('C:\\Kayak\\prix.pdf'),
    write: vi.fn<AttachmentSaverOptions['write']>().mockResolvedValue(undefined),
    log: { warn: vi.fn<(message: string) => void>() },
    now: () => clock.now,
    ...values,
  };
  const request: SavingRequest = {
    read: () => Promise.resolve({ name: 'Prix: 2027', content: PDF }),
    isUserGesture: true,
    isShown: () => true,
    ...values,
  };
  const saveRequest = createAttachmentSaver(options);
  return { ...options, clock, save: (other: Partial<SavingRequest> = {}) => saveRequest({ ...request, ...other }) };
}

/** A refusal of the server, with the reason Voyager gives (google.rpc.ErrorInfo). */
function refusalOf(reason: string): ConnectError {
  const field = (number: number, text: string) => {
    const bytes = new TextEncoder().encode(text);
    return [number * 8 + 2, bytes.length, ...bytes];
  };
  const error = new ConnectError('Refused.', Code.NotFound);
  error.details.push({
    type: 'google.rpc.ErrorInfo',
    value: Uint8Array.from([...field(1, reason), ...field(2, 'voyager')]),
  });
  return error;
}

describe('createAttachmentSaver', () => {
  it('writes the file of the server where the user chooses', async () => {
    const { save, confirm, askWhere, write } = saver();

    expect(await save()).toBe('saved');

    expect(confirm).not.toHaveBeenCalled();
    expect(askWhere).toHaveBeenCalledExactlyOnceWith('Prix_ 2027.pdf');
    expect(write).toHaveBeenCalledExactlyOnceWith('C:\\Kayak\\prix.pdf', PDF);
  });

  it('writes nothing when the user gives up', async () => {
    const { save, write } = saver({ askWhere: () => Promise.resolve(undefined) });

    expect(await save()).toBe('cancelled');
    expect(write).not.toHaveBeenCalled();
  });

  it.each([
    ['ATTACHMENT_NOT_FOUND', refusalOf('ATTACHMENT_NOT_FOUND'), 'gone'],
    ['WISH_NOT_FOUND', refusalOf('WISH_NOT_FOUND'), 'gone'],
    ['no answer', new ConnectError('connect 127.0.0.1:5180', Code.Unavailable), 'unreachable'],
    ['another failure', new Error('connect 127.0.0.1:5180'), 'failed'],
  ])('asks nothing when the server gives no file (%s)', async (_, error, expected) => {
    const { save, askWhere, log } = saver({ read: () => Promise.reject(error) });

    expect(await save()).toBe(expected);

    expect(askWhere).not.toHaveBeenCalled();
    expect(vi.mocked(log.warn).mock.calls.flat().join(' ')).not.toContain('127.0.0.1');
  });

  it('opens nothing over another server, shown while the file came', async () => {
    const { save, askWhere } = saver({ isShown: () => false });

    expect(await save()).toBe('cancelled');
    expect(askWhere).not.toHaveBeenCalled();
  });

  it('refuses anything but a PDF, whatever its name', async () => {
    const content = new TextEncoder().encode('MZ a program');
    const { save, askWhere } = saver({ read: () => Promise.resolve({ name: 'prix.pdf', content }) });

    expect(await save()).toBe('failed');
    expect(askWhere).not.toHaveBeenCalled();
  });

  it('says that the file could not be written, and logs neither its name nor its place', async () => {
    const error = Object.assign(new Error("EACCES: open 'C:\\Kayak\\prix.pdf'"), { code: 'EACCES' });
    const { save, log } = saver({ write: () => Promise.reject(error) });

    expect(await save()).toBe('not-written');
    expect(log.warn).toHaveBeenCalledExactlyOnceWith('An attached file could not be written (EACCES).');
  });

  it('saves one file at a time, then another', async () => {
    let choose: (path: string | undefined) => void = () => undefined;
    const askWhere = vi.fn<AttachmentSaverOptions['askWhere']>().mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          choose = resolve;
        }),
    );
    askWhere.mockResolvedValue('C:\\Kayak\\prix.pdf');
    const { save } = saver({ askWhere });
    const first = save();
    await vi.waitFor(() => {
      expect(askWhere).toHaveBeenCalledOnce();
    });

    expect(await save()).toBe('busy');
    choose(undefined);
    expect(await first).toBe('cancelled');
    expect(await save()).toBe('saved');
  });
});

describe('createAttachmentSaver, without a gesture of the user', () => {
  it('asks them first, and saves the file they accept', async () => {
    const { save, confirm, write } = saver({ isUserGesture: false });

    expect(await save()).toBe('saved');

    expect(confirm).toHaveBeenCalledOnce();
    expect(write).toHaveBeenCalledOnce();
  });

  it('reads nothing once they refuse, and asks nothing for a while', async () => {
    const read = vi.fn<SavingRequest['read']>();
    const { save, confirm, clock } = saver({ isUserGesture: false, confirm: vi.fn().mockResolvedValue(false), read });

    expect(await save()).toBe('cancelled');
    clock.now += 29_999;
    expect(await save()).toBe('cancelled');
    expect(confirm).toHaveBeenCalledOnce();
    clock.now += 1;
    await save();

    expect(confirm).toHaveBeenCalledTimes(2);
    expect(read).not.toHaveBeenCalled();
  });

  it('asks nothing either after they gave up choosing a place, but obeys their next click', async () => {
    const askWhere = vi.fn<AttachmentSaverOptions['askWhere']>().mockResolvedValue('C:\\Kayak\\prix.pdf');
    askWhere.mockResolvedValueOnce(undefined);
    const { save, confirm } = saver({ askWhere });
    expect(await save()).toBe('cancelled');

    expect(await save({ isUserGesture: false })).toBe('cancelled');
    expect(confirm).not.toHaveBeenCalled();
    expect(askWhere).toHaveBeenCalledOnce();

    expect(await save()).toBe('saved');
  });
});

describe('writeWholeFile', () => {
  let directory = '';

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'voyager-save-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('writes the same bytes, in place of a file already there', async () => {
    const path = join(directory, 'prix.pdf');
    await writeFile(path, 'an older and longer file than the new one');

    await writeWholeFile(path, PDF);

    expect(new Uint8Array(await readFile(path))).toEqual(PDF);
    expect(await readdir(directory)).toEqual(['prix.pdf']);
  });

  it.runIf(process.platform === 'win32')('tells Windows that the file comes from the network', async () => {
    const path = join(directory, 'prix.pdf');

    await writeWholeFile(path, PDF);

    expect(await readFile(`${path}:Zone.Identifier`, 'utf8')).toContain('ZoneId=3');
  });

  it('leaves nothing behind when it fails', async () => {
    const path = join(directory, 'prix.pdf');
    // A folder of that name cannot be replaced by a file.
    await mkdir(path);

    await expect(writeWholeFile(path, PDF)).rejects.toThrow();

    expect(await readdir(directory)).toEqual(['prix.pdf']);
  });
});
