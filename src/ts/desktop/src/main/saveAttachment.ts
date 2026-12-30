// Saves on this computer a PDF attached to a wish, where the user chooses (spec
// docs/specs/projet-images-et-pieces-jointes.md, "Les pièces jointes", rule 5). A module of a plugin runs in the page
// and must reach nothing but its server (ADR-0020): so the page only says which file. The main process reads it from
// the server itself, checks that it is a PDF, and writes nothing before the user chose a place in a window of the
// system.
import { randomUUID } from 'node:crypto';
import { rename, rm, writeFile } from 'node:fs/promises';
import { setTimeout } from 'node:timers/promises';

import {
  Code,
  ConnectError,
  describeServerProblem,
  refusalReason,
  type AttachmentSaving,
  type GetWishAttachmentResponse,
} from '@voyager/grpc-client';

import { errorCode } from './describeError';
import { pdfFileName } from './savedFileName';

/** What every PDF starts with: `%PDF-`. */
const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d];

/** The refusals that say that the file is not there any more. */
const GONE_REASONS: readonly (string | undefined)[] = ['ATTACHMENT_NOT_FOUND', 'WISH_NOT_FOUND'];

/** What Windows reads to know that a file comes from the network: its reader then opens it with care. */
const FROM_THE_INTERNET = '[ZoneTransfer]\r\nZoneId=3\r\n';

/** How long the page can ask nothing by itself after the user refused: they must stay in control of the app. */
const PAUSE_AFTER_REFUSAL_MS = 30_000;

/** The wait before each new try to put the file in its place: an antivirus may still read what was just written. */
const RENAME_RETRIES_MS = [100, 300, 600];
const HELD_FILE_CODES: readonly string[] = ['EPERM', 'EACCES', 'EBUSY'];

/** What one page asks for. */
export interface SavingRequest {
  /** Reads the file from the server of the page. */
  readonly read: () => Promise<Pick<GetWishAttachmentResponse, 'name' | 'content'>>;
  /** Whether the user just used a button of the page. */
  readonly isUserGesture: boolean;
  /** Whether the page is still the one the user sees: they may show another server while the file comes. */
  readonly isShown: () => boolean;
}

export interface AttachmentSaverOptions {
  /** Asks the user whether they want to save a file, when they were not seen asking for it. */
  readonly confirm: () => Promise<boolean>;
  /** Asks the user where to save it, in a window of the system; undefined when they give up. */
  readonly askWhere: (proposedName: string) => Promise<string | undefined>;
  readonly write: (path: string, content: Uint8Array) => Promise<void>;
  /** Never receives a name nor a path: they are personal data. */
  readonly log: { readonly warn: (message: string) => void };
  /** The time now, in milliseconds. */
  readonly now: () => number;
}

function startsAsPdf(content: Uint8Array): boolean {
  return PDF_SIGNATURE.every((byte, index) => content[index] === byte);
}

/**
 * Saves the files the pages ask for, one at a time whatever the server. A module of a plugin may ask too, for a file it
 * attached itself: so without a gesture of the user the app first asks them, and asks nothing for a while once they
 * refused.
 */
export function createAttachmentSaver({ confirm, askWhere, write, log, now }: AttachmentSaverOptions) {
  let saving = false;
  let refusedAt: number | undefined;

  const isPaused = (): boolean => refusedAt !== undefined && now() - refusedAt < PAUSE_AFTER_REFUSAL_MS;
  const refused = (): AttachmentSaving => {
    refusedAt = now();
    return 'cancelled';
  };

  const save = async ({ read, isUserGesture, isShown }: SavingRequest): Promise<AttachmentSaving> => {
    if (!isUserGesture && !(await confirm())) {
      return refused();
    }
    let file: Awaited<ReturnType<typeof read>>;
    try {
      file = await read();
    } catch (error) {
      if (GONE_REASONS.includes(refusalReason(error))) {
        return 'gone';
      }
      // The code of the error, never its message, which may name the address of the server.
      log.warn(`An attached file could not be read from the server (${Code[ConnectError.from(error).code]}).`);
      return describeServerProblem(error) === 'unreachable' ? 'unreachable' : 'failed';
    }
    if (!startsAsPdf(file.content)) {
      log.warn('The server gave an attached file that is not a PDF: it was not saved.');
      return 'failed';
    }
    // Over another server, the window would seem to be about a file of that one.
    if (!isShown()) {
      return 'cancelled';
    }
    const path = await askWhere(pdfFileName(file.name));
    if (path === undefined) {
      return refused();
    }
    try {
      await write(path, file.content);
      return 'saved';
    } catch (error) {
      log.warn(`An attached file could not be written (${errorCode(error)}).`);
      return 'not-written';
    }
  };

  return async (request: SavingRequest): Promise<AttachmentSaving> => {
    if (saving) {
      return 'busy';
    }
    if (!request.isUserGesture && isPaused()) {
      return 'cancelled';
    }
    saving = true;
    try {
      return await save(request);
    } finally {
      saving = false;
    }
  };
}

/**
 * Writes a file the user saves, whole or not at all: under another name first, so that a full disk leaves neither half
 * a file nor a damaged one in place of the one it replaces.
 */
export async function writeWholeFile(path: string, content: Uint8Array): Promise<void> {
  const draft = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(draft, content, { flag: 'wx' });
    if (process.platform === 'win32') {
      // Not every disk keeps it, such as a USB key: the file is saved all the same.
      await writeFile(`${draft}:Zone.Identifier`, FROM_THE_INTERNET).catch(() => undefined);
    }
    await putInPlace(draft, path);
  } catch (error) {
    await rm(draft, { force: true });
    throw error;
  }
}

/** Gives the file its name, trying again while another program holds it for a moment. */
async function putInPlace(draft: string, path: string): Promise<void> {
  for (const wait of RENAME_RETRIES_MS) {
    try {
      await rename(draft, path);
      return;
    } catch (error) {
      if (!HELD_FILE_CODES.includes(errorCode(error))) {
        throw error;
      }
      await setTimeout(wait);
    }
  }
  await rename(draft, path);
}
