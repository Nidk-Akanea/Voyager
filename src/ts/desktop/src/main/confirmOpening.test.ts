import { describe, expect, it, vi } from 'vitest';

import { describeOpening } from './confirmOpening';

vi.mock('electron', () => ({ app: {}, BaseWindow: {}, dialog: {} }));

describe('describeOpening', () => {
  it.each([
    ['fr-FR', 'Ouvrir example.org:8080 dans votre navigateur ?', ['Ouvrir', 'Annuler']],
    ['en-GB', 'Open example.org:8080 in your browser?', ['Open', 'Cancel']],
    ['de', 'Ouvrir example.org:8080 dans votre navigateur ?', ['Ouvrir', 'Annuler']],
  ])('names the site in the language of the user (%s)', (locale, message, buttons) => {
    expect(describeOpening(new URL('https://example.org:8080/kayak'), locale)).toMatchObject({
      message,
      buttons,
      detail: 'https://example.org:8080/kayak',
    });
  });

  it('shows a look-alike letter of another alphabet for what it is', () => {
    expect(describeOpening(new URL('https://exämple.org'), 'fr').message).toContain('xn--exmple-cua.org');
  });

  it('shortens a long address', () => {
    expect(describeOpening(new URL(`https://example.org/${'a'.repeat(1000)}`), 'fr').detail).toHaveLength(301);
  });

  it('cancels by default', () => {
    expect(describeOpening(new URL('https://example.org'), 'fr')).toMatchObject({ defaultId: 1, cancelId: 1 });
  });
});
