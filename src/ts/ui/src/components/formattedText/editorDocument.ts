// What the editor holds, and the formatted text it stands for. Nothing else knows how the editor writes a document
// (ADR-0022).
import { create } from '@bufbuild/protobuf';
import type { JSONContent } from '@tiptap/core';

import {
  FormattedBlockKind,
  FormattedBlockSchema,
  type FormattedBlock,
  type FormattedRun,
  type FormattedText,
} from '@voyager/grpc-client';

import { groupBlocks, textOf, type BlockGroup } from './blocks';

/** The document of the editor that shows a text; an empty line without one. */
export function documentOf(text: FormattedText | undefined): JSONContent {
  const groups = groupBlocks(text?.blocks ?? []);
  return { type: 'doc', content: groups.length === 0 ? [{ type: 'paragraph' }] : groups.flatMap(nodesOf) };
}

/**
 * The text of the document of the editor, without the blank lines nor the spaces around it: the server drops them, and
 * what it gives back must then be the same. No block when nothing is written.
 */
export function readDocument(document: JSONContent): FormattedText {
  const blocks = blocksOfDocument(document);
  const first = blocks.findIndex(isNotBlank);
  const kept = first < 0 ? [] : blocks.slice(first, blocks.findLastIndex(isNotBlank) + 1);
  const [start, end] = [kept.at(0), kept.at(-1)];
  if (start !== undefined && end !== undefined) {
    start.runs = start.runs.slice(start.runs.findIndex(isNotBlankRun));
    end.runs = end.runs.slice(0, end.runs.findLastIndex(isNotBlankRun) + 1);
    const [firstRun, lastRun] = [start.runs.at(0), end.runs.at(-1)];
    if (firstRun !== undefined && lastRun !== undefined) {
      firstRun.text = firstRun.text.trimStart();
      lastRun.text = lastRun.text.trimEnd();
    }
  }
  return textOf(kept);
}

/** A block for each paragraph of the document of the editor, in order, even the blank ones. */
export function blocksOfDocument(document: JSONContent): FormattedBlock[] {
  return (document.content ?? []).flatMap(blocksOf);
}

function isNotBlank({ runs }: FormattedBlock): boolean {
  return runs.some(isNotBlankRun);
}

function isNotBlankRun({ text }: FormattedRun): boolean {
  return text.trim() !== '';
}

function nodesOf({ kind, blocks }: BlockGroup): JSONContent[] {
  const paragraphs = blocks.map((block) => ({
    type: 'paragraph',
    // The editor refuses a whole document for one empty piece.
    content: block.runs.filter(({ text }) => text !== '').map(textNodeOf),
  }));
  switch (kind) {
    case FormattedBlockKind.BULLET_ITEM:
      return [{ type: 'bulletList', content: paragraphs.map(itemOf) }];
    case FormattedBlockKind.NUMBERED_ITEM:
      return [{ type: 'orderedList', content: paragraphs.map(itemOf) }];
    default:
      return paragraphs;
  }
}

function itemOf(paragraph: JSONContent): JSONContent {
  return { type: 'listItem', content: [paragraph] };
}

function textNodeOf({ text, bold, italic }: FormattedRun): JSONContent {
  return {
    type: 'text',
    text,
    marks: [...(bold ? [{ type: 'bold' }] : []), ...(italic ? [{ type: 'italic' }] : [])],
  };
}

function blocksOf(node: JSONContent): FormattedBlock[] {
  switch (node.type) {
    case 'bulletList':
      return itemsOf(node, FormattedBlockKind.BULLET_ITEM);
    case 'orderedList':
      return itemsOf(node, FormattedBlockKind.NUMBERED_ITEM);
    default:
      return [blockOf(node, FormattedBlockKind.PARAGRAPH)];
  }
}

function itemsOf(list: JSONContent, kind: FormattedBlockKind): FormattedBlock[] {
  return (list.content ?? []).flatMap((item) => (item.content ?? []).map((paragraph) => blockOf(paragraph, kind)));
}

function blockOf(paragraph: JSONContent, kind: FormattedBlockKind): FormattedBlock {
  return create(FormattedBlockSchema, {
    kind,
    runs: (paragraph.content ?? []).map(({ text, marks }) => ({
      text: text ?? '',
      bold: marks?.some(({ type }) => type === 'bold') ?? false,
      italic: marks?.some(({ type }) => type === 'italic') ?? false,
    })),
  });
}
