// The name the app proposes for a file the user saves: the one the members gave it, made fit for Windows. The user
// still changes it in the window of the system.

/** What the extension of a PDF is, whatever the members call the file. */
const PDF_EXTENSION = '.pdf';

/** Long enough for a name of the members, short enough for the longest paths Windows accepts. */
const MAXIMUM_LENGTH = 120;

/** What to call a file whose name has nothing Windows accepts. */
const DEFAULT_NAME = 'Voyager';

// Control characters and those with a meaning in a path.
// eslint-disable-next-line no-control-regex -- they are what a file name must not have.
const FORBIDDEN_CHARACTERS = /[\u0000-\u001f\u007f<>:"/\\|?*]/g;

/** The names Windows keeps for its devices, whatever follows the first dot. */
const DEVICE_NAME = /^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i;

/** The name to propose for a PDF: always one that ends in `.pdf`, and never a path. */
export function pdfFileName(name: string): string {
  const cleaned = name.replace(FORBIDDEN_CHARACTERS, '_').trim();
  const base = cleaned.toLowerCase().endsWith(PDF_EXTENSION) ? cleaned.slice(0, -PDF_EXTENSION.length) : cleaned;
  // A character of two halves is kept whole or left out; Windows accepts no space nor dot at the end.
  const shortened = base
    .slice(0, MAXIMUM_LENGTH)
    .replace(/[\ud800-\udbff]$/, '')
    .replace(/[. ]+$/, '');
  const safe = DEVICE_NAME.test(shortened) ? `_${shortened}` : shortened;
  return `${safe === '' ? DEFAULT_NAME : safe}${PDF_EXTENSION}`;
}
