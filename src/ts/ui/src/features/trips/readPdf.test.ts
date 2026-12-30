import { describe, expect, it } from 'vitest';

import { readPdf } from './readPdf';

const MAXIMUM_BYTES = 10 * 1024 * 1024;

function pdfOf(bytes: number) {
  return new Blob(['%PDF-', new Uint8Array(bytes - 5)]);
}

describe('readPdf', () => {
  it('gives the content unchanged', async () => {
    expect(await readPdf(new Blob(['%PDF-1.7 kayak']))).toEqual(new TextEncoder().encode('%PDF-1.7 kayak'));
  });

  it('accepts the heaviest file, and refuses a heavier one', async () => {
    expect((await readPdf(pdfOf(MAXIMUM_BYTES))).length).toBe(MAXIMUM_BYTES);
    await expect(readPdf(pdfOf(MAXIMUM_BYTES + 1))).rejects.toMatchObject({ refusal: 'too-heavy' });
  });

  it.each(['', '%PDF', 'MZ a program', ' %PDF-1.7'])('refuses a file that is not a PDF (%j)', async (content) => {
    await expect(readPdf(new File([content], 'programme.pdf'))).rejects.toMatchObject({ refusal: 'not-a-pdf' });
  });
});
