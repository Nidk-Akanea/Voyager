// Asks the user, in a window of the system the page can neither draw nor click, whether to save an attached file when
// the app did not see them ask for it: some assistive tools make no click, and a module of a plugin could ask by
// itself.
import { app, dialog, type BaseWindow } from 'electron';

/** The places of the buttons in the question. */
const SAVE_BUTTON = 0;
const CANCEL_BUTTON = 1;

const FRENCH = {
  message: 'Enregistrer une pièce jointe sur cet ordinateur ?',
  detail: 'Refusez si vous n’avez rien demandé. Vous choisirez ensuite où l’enregistrer.',
  buttons: ['Enregistrer', 'Annuler'],
};
const ENGLISH = {
  message: 'Save an attached file on this computer?',
  detail: 'Refuse if you asked for nothing. You will then choose where to save it.',
  buttons: ['Save', 'Cancel'],
};

/** What to ask, in the language of the user: French or English, like the user interface. */
export function describeSaving(locale: string) {
  return {
    type: 'question' as const,
    ...(locale.toLowerCase().startsWith('en') ? ENGLISH : FRENCH),
    // The Enter key cancels: the user may be typing when the question appears.
    defaultId: CANCEL_BUTTON,
    cancelId: CANCEL_BUTTON,
    noLink: true,
  };
}

/** Asks whether to save a file; false when the user cancels or closes the question. */
export async function confirmSaving(window: BaseWindow): Promise<boolean> {
  const { response } = await dialog.showMessageBox(window, describeSaving(app.getLocale()));
  return response === SAVE_BUTTON;
}
