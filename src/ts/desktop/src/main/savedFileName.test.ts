import { describe, expect, it } from 'vitest';

import { pdfFileName } from './savedFileName';

describe('pdfFileName', () => {
  it.each([
    ['programme.pdf', 'programme.pdf'],
    ['Programme.PDF', 'Programme.pdf'],
    ['Grille des prix 2027', 'Grille des prix 2027.pdf'],
    ['programme.exe', 'programme.exe.pdf'],
    ['..\\..\\Windows\\kayak', '.._.._Windows_kayak.pdf'],
    ['C:/kayak?', 'C__kayak_.pdf'],
    ['a\u0000b\nc', 'a_b_c.pdf'],
    ['kayak. . ', 'kayak.pdf'],
    ['nul', '_nul.pdf'],
    ['COM1.txt', '_COM1.txt.pdf'],
    ['console', 'console.pdf'],
    ['.pdf', 'Voyager.pdf'],
    [' ', 'Voyager.pdf'],
  ])('proposes for %j the name %j', (name, expected) => {
    expect(pdfFileName(name)).toBe(expected);
  });

  it('shortens a long name without cutting a character in two', () => {
    expect(pdfFileName(`${'a'.repeat(119)}🛶.pdf`)).toBe(`${'a'.repeat(119)}.pdf`);
  });
});
