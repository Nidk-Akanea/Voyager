// Reads what the user pastes from a page, a mail or a text processor: bold, italics and lists stay, everything else goes
// (spec docs/specs/projet-details-d-une-envie.md, "La note mise en forme"). A list has one level, and a line break starts
// another block (ADR-0022).
import { create } from '@bufbuild/protobuf';

import { FormattedBlockKind, FormattedBlockSchema, type FormattedBlock, type FormattedRun } from '@voyager/grpc-client';

import { groupBlocks } from './blocks';

// The attribute the editor puts on what it copies, with how deep both ends are open.
const EDITOR_MARK = 'data-pm-slice';

// What starts on its own line. The cells of a table do not: a row makes a line.
const LINES = new Set(
  (
    'address article aside blockquote body dd details div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 ' +
    'h6 header hr li main nav ol p pre section summary table tr ul'
  ).split(' '),
);
// What holds no text to read.
const SKIPPED = new Set(
  'audio canvas head iframe math noscript object script select style svg template video'.split(' '),
);

/** What the `style` attribute of an element says. Read as text: a browser hides what only text processors know. */
type Style = ReadonlyMap<string, string>;

interface Look {
  readonly kind: FormattedBlockKind;
  readonly bold: boolean;
  readonly italic: boolean;
  /** Its spaces and its line breaks count. */
  readonly preformatted: boolean;
}

/** The blocks of a pasted page. Nothing in it runs nor loads. */
export function readPastedHtml(html: string): readonly FormattedBlock[] {
  const page = new DOMParser().parseFromString(html, 'text/html');
  const reader = new PastedText(page.querySelector(`[${EDITOR_MARK}]`) !== null);
  reader.read(page.body, {
    kind: FormattedBlockKind.PARAGRAPH,
    bold: false,
    italic: false,
    preformatted: false,
  });
  reader.endLine();
  return reader.blocks;
}

/** The pasted page with only what a formatted text can say, for the editor. */
export function cleanPastedHtml(html: string): string {
  const blocks = readPastedHtml(html);
  const page = pageOf(blocks);
  // Marked as the editor marks what it copies, so that it keeps every space. Both ends stay open, however deep they are: a
  // word goes into the line it is pasted in.
  return page.replace('>', ` ${EDITOR_MARK}="${depthOf(blocks.at(0))} ${depthOf(blocks.at(-1))} []">`);
}

/** The lines of a plain text. A tab becomes a space, as on the server. */
export function linesOfPlainText(text: string): string[] {
  return text.replaceAll('\t', ' ').split(/\r\n?|\n/);
}

function depthOf(block: FormattedBlock | undefined): string {
  return block?.kind === FormattedBlockKind.PARAGRAPH ? '1' : '3';
}

function pageOf(blocks: readonly FormattedBlock[]): string {
  return groupBlocks(blocks)
    .map(({ kind, blocks }) => {
      const paragraphs = blocks.map((block) => `<p>${block.runs.map(htmlOf).join('')}</p>`);
      const items = paragraphs.map((paragraph) => `<li>${paragraph}</li>`).join('');
      switch (kind) {
        case FormattedBlockKind.BULLET_ITEM:
          return `<ul>${items}</ul>`;
        case FormattedBlockKind.NUMBERED_ITEM:
          return `<ol>${items}</ol>`;
        default:
          return paragraphs.join('');
      }
    })
    .join('');
}

class PastedText {
  readonly blocks: FormattedBlock[] = [];
  private line: FormattedBlock | undefined;

  /** `fromEditor`: it was copied from an editor like ours, where every space counts. */
  constructor(private readonly fromEditor: boolean) {}

  read(element: Element, look: Look): void {
    for (const node of element.childNodes) {
      if (node instanceof Element) {
        this.readElement(node, look);
      } else if (node.nodeType === Node.TEXT_NODE) {
        this.readText(node.textContent ?? '', look);
      }
    }
  }

  /** Ends the line being read, if there is one. */
  endLine(): void {
    if (this.line === undefined) {
      return;
    }
    const { runs } = this.line;
    // A line of spaces only, as text processors write an empty one, is an empty line.
    if (runs.every(({ text }) => text.trim() === '')) {
      runs.length = 0;
    }
    this.blocks.push(this.line);
    this.line = undefined;
  }

  private readElement(element: Element, around: Look): void {
    const name = element.localName;
    const style = styleOf(element);
    if (SKIPPED.has(name) || style.get('display') === 'none' || isWordMarker(style)) {
      return;
    }
    if (name === 'br') {
      // A browser adds this one after the last line it copies.
      if (element.classList.contains('Apple-interchange-newline')) {
        return;
      }
      this.startLine(around);
      this.endLine();
      return;
    }
    if (name === 'td' || name === 'th') {
      this.append(' ', around);
    }

    const look = lookOf(element, name, style, around, this.fromEditor);
    if (!LINES.has(name)) {
      this.read(element, look);
      return;
    }
    this.endLine();
    // An empty line of the editor itself, or of a text processor.
    if (name === 'p' && element.childNodes.length === 0) {
      this.startLine(look);
    }
    this.read(element, look);
    this.endLine();
  }

  private readText(text: string, look: Look): void {
    if (!look.preformatted) {
      this.append(text.replaceAll(/[ \t\r\n\f]+/g, ' '), look);
      return;
    }
    linesOfPlainText(text).forEach((line, index) => {
      if (index > 0) {
        this.startLine(look);
        this.endLine();
      }
      this.append(line, look);
    });
  }

  private startLine(look: Look): FormattedBlock {
    this.line ??= create(FormattedBlockSchema, { kind: look.kind });
    return this.line;
  }

  private append(text: string, look: Look): void {
    const last = this.line?.runs.at(-1);
    // As a browser shows it: no space at the start of a line, nor after another one.
    const shown = !look.preformatted && (last?.text.endsWith(' ') ?? true) ? text.replace(/^ +/, '') : text;
    if (shown === '') {
      return;
    }
    if (last?.bold === look.bold && last.italic === look.italic) {
      last.text += shown;
    } else {
      const { runs } = create(FormattedBlockSchema, { runs: [{ text: shown, bold: look.bold, italic: look.italic }] });
      this.startLine(look).runs.push(...runs);
    }
  }
}

function lookOf(element: Element, name: string, style: Style, around: Look, fromEditor: boolean): Look {
  return {
    kind: kindOf(element, name, style, around.kind),
    // The style wins over the tag: some text processors wrap the whole text in a <b> that is not bold.
    bold: isBold(style.get('font-weight')) ?? (around.bold || name === 'b' || name === 'strong'),
    italic: isItalic(style.get('font-style')) ?? (around.italic || name === 'i' || name === 'em'),
    preformatted: around.preformatted || name === 'pre' || (fromEditor && name === 'p'),
  };
}

function kindOf(element: Element, name: string, style: Style, around: FormattedBlockKind): FormattedBlockKind {
  if (name === 'ul') {
    return FormattedBlockKind.BULLET_ITEM;
  }
  if (name === 'ol') {
    return FormattedBlockKind.NUMBERED_ITEM;
  }
  if (name === 'li') {
    return around === FormattedBlockKind.PARAGRAPH ? FormattedBlockKind.BULLET_ITEM : around;
  }
  // Word writes its lists as paragraphs, each with its marker as text.
  if (style.has('mso-list') && style.get('mso-list') !== 'none' && !isWordMarker(style)) {
    const marker = [...element.querySelectorAll('[style]')].find((candidate) => isWordMarker(styleOf(candidate)));
    return /^[0-9a-z]+[.)]/i.test(marker?.textContent.trim() ?? '')
      ? FormattedBlockKind.NUMBERED_ITEM
      : FormattedBlockKind.BULLET_ITEM;
  }
  return around;
}

function isWordMarker(style: Style): boolean {
  return style.get('mso-list') === 'ignore';
}

/** Undefined when the style does not say. */
function isBold(weight: string | undefined): boolean | undefined {
  if (weight === undefined) {
    return undefined;
  }
  return weight.startsWith('bold') || Number(weight) >= 600;
}

/** Undefined when the style does not say. */
function isItalic(slant: string | undefined): boolean | undefined {
  return slant === undefined ? undefined : slant.startsWith('italic') || slant.startsWith('oblique');
}

function styleOf(element: Element): Style {
  const declarations = (element.getAttribute('style') ?? '').split(';').map((declaration) => {
    const colon = declaration.indexOf(':');
    return [
      declaration.slice(0, colon).trim().toLowerCase(),
      declaration
        .slice(colon + 1)
        .trim()
        .toLowerCase(),
    ] as const;
  });
  return new Map(declarations);
}

function htmlOf({ text, bold, italic }: FormattedRun): string {
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const slanted = italic ? `<em>${escaped}</em>` : escaped;
  return bold ? `<strong>${slanted}</strong>` : slanted;
}
