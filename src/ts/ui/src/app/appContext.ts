// Values shared by every screen: the language, the server shown and its clients.
import { createContext, useContext } from 'react';

import type { AttachmentSaving, RegisteredServer, VoyagerClients } from '@voyager/grpc-client';

import type { Locale } from '../i18n/localization';
import type { PluginRuntime } from '../plugins/pluginRuntime';
import type { WindowClosing } from './closeGuard';

/** Saves on this computer a file attached to a wish, where the user chooses, and says what became of it. */
export type SaveAttachment = (wishId: string, attachmentId: string) => Promise<AttachmentSaving>;

/** The trips the user opened on this computer, kept by the desktop app. */
export interface OpenedTrips {
  /** The identifiers, the last trip opened first. */
  readonly list: () => Promise<readonly string[]>;
  readonly markOpened: (tripId: string) => Promise<void>;
}

export interface AppContextValue {
  readonly locale: Locale;
  /** The server the screens show; undefined in tests that need none. */
  readonly server?: RegisteredServer;
  /** The version of the app, shown next to the server's; undefined when unknown. */
  readonly appVersion?: string;
  /** The clients of that server, through the main process. */
  readonly clients: VoyagerClients;
  /** By the desktop app: the page reaches no file of the computer. Undefined in tests that need none. */
  readonly saveAttachment?: SaveAttachment;
  /** Undefined in tests that need none: no trip was opened. */
  readonly openedTrips?: OpenedTrips;
  /** The closing of the window, which waits for what is not saved. Undefined in tests that need none. */
  readonly windowClosing?: WindowClosing;
  /** How plugin modules and translations are loaded; tests give one that loads nothing from the network. */
  readonly pluginRuntime: PluginRuntime;
}

export const AppContext = createContext<AppContextValue | null>(null);

/** The language, the server and its clients, for the running app. */
export function useAppContext(): AppContextValue {
  const value = useContext(AppContext);
  if (value === null) {
    throw new Error('useAppContext must be used inside AppProviders.');
  }
  return value;
}
