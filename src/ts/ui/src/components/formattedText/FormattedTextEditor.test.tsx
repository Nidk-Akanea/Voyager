// @vitest-environment jsdom
import { create } from '@bufbuild/protobuf';
import { FluentProvider, webLightTheme } from '@fluentui/react-components';
import { LocalizationProvider } from '@fluent/react';
import type { Editor } from '@tiptap/core';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { FormattedBlockKind, FormattedTextSchema, type FormattedText } from '@voyager/grpc-client';

import { createLocalization } from '../../i18n/localization';
import { isSameText, textOf } from './blocks';
import { FormattedTextEditor } from './FormattedTextEditor';
import { FormattedTextView } from './FormattedTextView';

const NOTE = create(FormattedTextSchema, {
  blocks: [
    {
      kind: FormattedBlockKind.PARAGRAPH,
      runs: [{ text: 'Prix : 2 * 15, voir *ici*  ' }, { text: 'vite', bold: true }],
    },
    { kind: FormattedBlockKind.PARAGRAPH },
    { kind: FormattedBlockKind.BULLET_ITEM, runs: [{ text: 'Le matin', italic: true }] },
    { kind: FormattedBlockKind.BULLET_ITEM, runs: [{ text: 'Le soir', bold: true, italic: true }] },
    { kind: FormattedBlockKind.NUMBERED_ITEM, runs: [{ text: 'Réserver' }] },
  ],
});

function openEditor(start: FormattedText | undefined) {
  const typed: { text?: FormattedText } = {};
  const page = (readOnly: boolean) => (
    <LocalizationProvider l10n={createLocalization('fr')}>
      <FluentProvider theme={webLightTheme}>
        <FormattedTextEditor
          label="Note"
          start={start}
          readOnly={readOnly}
          aria-describedby="hint"
          onChange={(text) => {
            typed.text = text;
          }}
        />
      </FluentProvider>
    </LocalizationProvider>
  );
  const { rerender } = render(page(false));
  const field = screen.getByRole<EditorField>('textbox', { name: 'Note' });
  const select = (from: number, to: number) => {
    act(() => {
      field.editor.commands.setTextSelection({ from, to });
    });
  };
  const setReadOnly = (readOnly: boolean) => {
    rerender(page(readOnly));
  };
  return { typed, field, select, setReadOnly };
}

/** The editor puts itself on its field. */
type EditorField = HTMLElement & { readonly editor: Editor };

/** The kinds and the characters of the blocks, in short. */
function linesOf(text: FormattedText | undefined): string[] {
  return (text?.blocks ?? []).map(({ kind, runs }) => `${String(kind)} ${runs.map((run) => run.text).join('')}`);
}

/** What the editor puts in the clipboard. */
function copy(field: HTMLElement): Record<string, string> {
  const data: Record<string, string> = {};
  const event = new Event('copy', { bubbles: true, cancelable: true });
  Object.assign(event, {
    clipboardData: {
      clearData: vi.fn(),
      setData: (type: string, value: string) => {
        data[type] = value;
      },
    },
  });
  act(() => {
    field.dispatchEvent(event);
  });
  return data;
}

function paste(field: HTMLElement, data: Readonly<Record<string, string>>) {
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.assign(event, {
    clipboardData: { getData: (type: string) => data[type] ?? '', files: [], types: Object.keys(data) },
  });
  act(() => {
    field.dispatchEvent(event);
  });
}

// Not the click of userEvent: in jsdom, it moves the selection of the editor, which a button never does in a browser.
const press = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
};
const isPressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed') === 'true';

describe('FormattedTextEditor', () => {
  beforeAll(() => {
    // jsdom lays out nothing: the editor asks where its cursor is, to bring it into view.
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () => new DOMRect();
    vi.stubGlobal('scrollTo', vi.fn());
  });

  it('opens on the note and gives it back as it was', () => {
    const { typed, field } = openEditor(NOTE);
    expect(within(field).getAllByRole('listitem')).toHaveLength(3);
    expect(typed.text).toBeUndefined();

    press('Italique');
    paste(field, { 'text/plain': 'x' });
    press('Annuler la frappe');

    expect(isSameText(typed.text, NOTE)).toBe(true);
  });

  it('formats what is written with its buttons', () => {
    const { typed, field } = openEditor(undefined);

    press('Gras');
    expect(isPressed('Gras')).toBe(true);
    paste(field, { 'text/plain': '2 * 15 * 3' });
    press('Puces');
    expect(isPressed('Puces')).toBe(true);
    expect(typed.text?.blocks).toMatchObject([
      { kind: FormattedBlockKind.BULLET_ITEM, runs: [{ text: '2 * 15 * 3', bold: true, italic: false }] },
    ]);

    press('Numéros');
    expect(typed.text?.blocks).toMatchObject([{ kind: FormattedBlockKind.NUMBERED_ITEM }]);
    press('Numéros');
    expect(typed.text?.blocks).toMatchObject([{ kind: FormattedBlockKind.PARAGRAPH }]);
  });

  it('pastes a page without its colors nor its images, and a text line by line', () => {
    const { typed, field } = openEditor(undefined);

    paste(field, {
      'text/html': '<p style="color:red">a <b>b</b><img src="x.png"></p><ul><li>c<ul><li>d</li></ul></li></ul>',
      'text/plain': 'unused',
    });
    expect(typed.text?.blocks).toMatchObject([
      { kind: FormattedBlockKind.PARAGRAPH, runs: [{ text: 'a ' }, { text: 'b', bold: true }] },
      { kind: FormattedBlockKind.BULLET_ITEM, runs: [{ text: 'c' }] },
      { kind: FormattedBlockKind.BULLET_ITEM, runs: [{ text: 'd' }] },
    ]);

    const before = typed.text;
    paste(field, { 'text/html': '<img src="x.png">' });
    expect(typed.text).toBe(before);
  });

  it('pastes a plain text line by line, with its empty lines', () => {
    const { typed, field } = openEditor(undefined);
    paste(field, { 'text/plain': 'a\r\n\r\n*b*\n' });
    expect(typed.text?.blocks.map(({ runs }) => runs.map(({ text }) => text))).toEqual([['a'], [], ['*b*']]);
  });

  it('makes a list of several lines, changes its kind, and goes back', () => {
    const { typed, field } = openEditor(undefined);
    paste(field, { 'text/plain': 'a\nb\nc' });
    act(() => {
      field.editor.commands.selectAll();
    });

    press('Puces');
    expect(linesOf(typed.text)).toEqual(['2 a', '2 b', '2 c']);
    press('Annuler la frappe');
    expect(linesOf(typed.text)).toEqual(['1 a', '1 b', '1 c']);
    press('Rétablir');
    expect(within(field).getAllByRole('list')).toHaveLength(1);

    press('Numéros');
    expect(linesOf(typed.text)).toEqual(['3 a', '3 b', '3 c']);
    press('Numéros');
    expect(linesOf(typed.text)).toEqual(['1 a', '1 b', '1 c']);
  });

  it('adds the lines selected with a list to it, and leaves the others', () => {
    const { typed, field, select } = openEditor(undefined);
    paste(field, { 'text/html': '<ul><li>a</li><li>b</li></ul><p>c</p><p>d</p>' });
    // From the second line of the list to the paragraph after it.
    select(8, 13);
    press('Puces');

    expect(linesOf(typed.text)).toEqual(['2 a', '2 b', '2 c', '1 d']);
    expect(within(field).getAllByRole('list')).toHaveLength(1);
    expect(field.editor.state.selection.$to.parent.textContent).toBe('c');
  });

  it('keeps the spaces of what is copied in the note', () => {
    const { typed, field, select } = openEditor(undefined);
    paste(field, { 'text/plain': 'Prix 15  euros' });
    select(5, 10);
    const copied = copy(field);
    select(15, 15);
    paste(field, copied);
    expect(linesOf(typed.text)).toEqual(['1 Prix 15  euros 15']);

    select(5, 5);
    paste(field, copied);
    expect(linesOf(typed.text)).toEqual(['1 Prix 15   15  euros 15']);
  });

  it('pastes the spaces and the tabs of a text laid out by hand', () => {
    const { typed, field } = openEditor(undefined);
    paste(field, { 'text/html': '<p>a</p><pre>    b  c\td</pre>' });
    expect(linesOf(typed.text)).toEqual(['1 a', '1     b  c d']);
    act(() => {
      field.editor.commands.selectAll();
    });
    paste(field, { 'text/plain': 'Kayak\t15' });
    expect(linesOf(typed.text)).toEqual(['1 Kayak 15']);
  });

  it('changes nothing while the note is sent', () => {
    const { typed, field, setReadOnly } = openEditor(NOTE);
    expect(field.getAttribute('aria-describedby')).toBe('hint');

    setReadOnly(true);
    expect(field.getAttribute('contenteditable')).toBe('false');
    paste(field, { 'text/plain': 'x' });
    press('Puces');
    expect(typed.text).toBeUndefined();

    setReadOnly(false);
    expect(field.getAttribute('contenteditable')).toBe('true');
  });

  it('drops the spaces and the blank lines around, as the server does', () => {
    const { typed, field } = openEditor(undefined);
    paste(field, { 'text/plain': '\n  \n a\n\n b \n \n\n' });
    expect(linesOf(typed.text)).toEqual(['1 a', '1 ', '1  b']);
  });

  it('gives no text at all once everything is removed', () => {
    const { typed, field } = openEditor(undefined);
    paste(field, { 'text/plain': 'a' });
    press('Annuler la frappe');
    expect(isSameText(typed.text, undefined)).toBe(true);
    expect(isSameText(typed.text, textOf([]))).toBe(true);
  });
});

describe('FormattedTextView', () => {
  it('shows the paragraphs, the lists, the bold and the italics, and never reads HTML', () => {
    const { container } = render(
      <FormattedTextView
        text={create(FormattedTextSchema, {
          blocks: [...NOTE.blocks, { kind: FormattedBlockKind.PARAGRAPH, runs: [{ text: '<img src=x>' }] }],
        })}
      />,
    );
    expect(container.firstElementChild?.innerHTML).toBe(
      '<p>Prix : 2 * 15, voir *ici*  <strong>vite</strong></p><p></p>' +
        '<ul><li><em>Le matin</em></li><li><strong><em>Le soir</em></strong></li></ul><ol><li>Réserver</li></ol>' +
        '<p>&lt;img src=x&gt;</p>',
    );
  });
});
