// Reads a file the user chose to attach to a wish (spec docs/specs/projet-images-et-pieces-jointes.md, "Les pièces
// jointes", rules 1 and 2). The server refuses the same files: this only says it sooner, without sending them.

// Must match WishAttachmentFile.cs in src/dotnet/Voyager.Core/Trips.
const MAXIMUM_BYTES = 10 * 1024 * 1024;
const PDF_SIGNATURE = '%PDF-';

/** Why a file cannot be attached. Choosing it again would change nothing. */
export type PdfRefusal = 'too-heavy' | 'not-a-pdf';

export class PdfRefusedError extends Error {
  constructor(readonly refusal: PdfRefusal) {
    super(`The file cannot be attached: ${refusal}.`);
    this.name = 'PdfRefusedError';
  }
}

/**
 * The content of a PDF, unchanged. Its first bytes say what it is, whatever its name.
 * @throws PdfRefusedError when the file cannot be attached.
 */
export async function readPdf(file: Blob): Promise<Uint8Array> {
  const start = String.fromCharCode(...new Uint8Array(await file.slice(0, PDF_SIGNATURE.length).arrayBuffer()));
  if (start !== PDF_SIGNATURE) {
    throw new PdfRefusedError('not-a-pdf');
  }
  if (file.size > MAXIMUM_BYTES) {
    throw new PdfRefusedError('too-heavy');
  }
  return new Uint8Array(await file.arrayBuffer());
}
