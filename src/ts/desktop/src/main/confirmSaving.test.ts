import { describe, expect, it, vi } from 'vitest';

import { describeSaving } from './confirmSaving';

vi.mock('electron', () => ({ app: {}, dialog: {} }));

describe('describeSaving', () => {
  it.each([
    ['fr', 'Enregistrer une pièce jointe sur cet ordinateur ?'],
    ['en-GB', 'Save an attached file on this computer?'],
  ])('asks in the language of the user (%s)', (locale, message) => {
    expect(describeSaving(locale).message).toBe(message);
  });

  it('gives the Enter key to the cancellation', () => {
    const { buttons, defaultId, cancelId } = describeSaving('fr');

    expect(buttons[defaultId]).toBe('Annuler');
    expect(cancelId).toBe(defaultId);
  });
});
