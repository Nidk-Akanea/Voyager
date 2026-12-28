// Asks the user, in a window of the system the page can neither draw nor click, before a site opens in their browser.
import { app, BaseWindow, dialog } from 'electron';

/** Enough to see what an address holds, without filling the screen. */
const SHOWN_ADDRESS_LENGTH = 300;

/** The places of the buttons in the question. */
const OPEN_BUTTON = 0;
const CANCEL_BUTTON = 1;

interface Messages {
  readonly question: (site: string) => string;
  readonly open: string;
  readonly cancel: string;
}

// The only texts of the main process: the page holds all the others, as Fluent messages.
const FRENCH: Messages = {
  question: (site) => `Ouvrir ${site} dans votre navigateur ?`,
  open: 'Ouvrir',
  cancel: 'Annuler',
};
const ENGLISH: Messages = {
  question: (site) => `Open ${site} in your browser?`,
  open: 'Open',
  cancel: 'Cancel',
};

/** What to show for an address, in the language of the user: French or English, like the user interface. */
export function describeOpening(address: URL, locale: string) {
  const messages = locale.toLowerCase().startsWith('en') ? ENGLISH : FRENCH;
  const { href } = address;
  return {
    type: 'question' as const,
    message: messages.question(address.host),
    detail: href.length > SHOWN_ADDRESS_LENGTH ? `${href.slice(0, SHOWN_ADDRESS_LENGTH)}…` : href,
    buttons: [messages.open, messages.cancel],
    // The Enter key cancels: the user may be typing when the question appears.
    defaultId: CANCEL_BUTTON,
    cancelId: CANCEL_BUTTON,
    noLink: true,
  };
}

/** Asks whether to open an address; false when the user cancels or closes the question. */
export async function confirmOpening(address: URL): Promise<boolean> {
  const question = describeOpening(address, app.getLocale());
  const window = BaseWindow.getFocusedWindow();
  const { response } = await (window === null
    ? dialog.showMessageBox(question)
    : dialog.showMessageBox(window, question));
  return response === OPEN_BUTTON;
}
