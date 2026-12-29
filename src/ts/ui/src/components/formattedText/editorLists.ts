// The lists of the editor: turning lines into a list and back, and keeping them as they are saved.
import type { Command, JSONContent } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import type { Node } from '@tiptap/pm/model';
import { Plugin, TextSelection } from '@tiptap/pm/state';

import { FormattedBlockKind } from '@voyager/grpc-client';

import { textOf } from './blocks';
import { blocksOfDocument, documentOf } from './editorDocument';

/** Where a paragraph of the document starts and ends, inside it. */
interface Line {
  readonly start: number;
  readonly end: number;
}

/** Makes the selected lines a list of this kind; paragraphs again when they all are one already. */
export function toggleLines(kind: FormattedBlockKind): Command {
  return ({ state, tr, dispatch }) => {
    const { from, to } = tr.selection;
    const lines = linesOf(tr.doc);
    const isSelected = (line: Line | undefined) => line !== undefined && line.start <= to && line.end >= from;
    // A block for each paragraph, in the same order.
    const blocks = blocksOfDocument(tr.doc.toJSON() as JSONContent);
    const isOn = blocks.every((block, index) => !isSelected(lines[index]) || block.kind === kind);
    for (const [index, block] of blocks.entries()) {
      if (isSelected(lines[index])) {
        block.kind = isOn ? FormattedBlockKind.PARAGRAPH : kind;
      }
    }

    if (dispatch !== undefined) {
      const marks = state.storedMarks;
      tr.replaceWith(0, tr.doc.content.size, state.schema.nodeFromJSON(documentOf(textOf(blocks))).content);
      const changed = linesOf(tr.doc);
      tr.setSelection(TextSelection.create(tr.doc, moved(from, lines, changed), moved(to, lines, changed)));
      tr.setStoredMarks(marks);
      // A step of its own to undo: the whole document changed, which would take what was just typed with it.
      closeHistory(tr);
    }
    return true;
  };
}

/** Two lists of a kind that touch become one, as they are saved: their numbers then follow each other. */
export const joinLists = new Plugin({
  appendTransaction: (transactions, _before, { doc, tr }) => {
    if (!transactions.some((transaction) => transaction.docChanged)) {
      return null;
    }
    // From the end, so that the places before stay true.
    let end = doc.content.size;
    for (let index = doc.childCount - 1; index > 0; index--) {
      const list = doc.child(index);
      const start = end - list.nodeSize;
      if (!list.isTextblock && doc.child(index - 1).type === list.type) {
        tr.join(start);
      }
      end = start;
    }
    return tr.docChanged ? tr : null;
  },
});

function linesOf(doc: Node): readonly Line[] {
  const lines: Line[] = [];
  doc.descendants((node, position) => {
    if (node.isTextblock) {
      lines.push({ start: position + 1, end: position + 1 + node.content.size });
    }
  });
  return lines;
}

/** Where a place of the former lines is in the new ones. */
function moved(place: number, before: readonly Line[], after: readonly Line[]): number {
  const index = Math.max(
    before.findLastIndex(({ start }) => start <= place),
    0,
  );
  const [line, now] = [before[index], after[index]];
  if (line === undefined || now === undefined) {
    return place;
  }
  return now.start + Math.min(Math.max(place, line.start), line.end) - line.start;
}
