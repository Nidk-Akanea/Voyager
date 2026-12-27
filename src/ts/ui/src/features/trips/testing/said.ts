// Finds the translated texts in the tests of the screens.

/** Matches a text without the invisible marks the translations put around their variables. */
export function said(expected: string | RegExp) {
  return (content: string) => {
    const plain = content.replace(/[\u2068\u2069]/g, '');
    return typeof expected === 'string' ? plain === expected : expected.test(plain);
  };
}
