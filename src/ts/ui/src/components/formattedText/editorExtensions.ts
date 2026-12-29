// What the editor knows: paragraphs, bold, italics and lists of one level, no more than a formatted text can say
// (ADR-0022).
import { Extension } from '@tiptap/core';
import { Bold } from '@tiptap/extension-bold';
import { Document } from '@tiptap/extension-document';
import { Italic } from '@tiptap/extension-italic';
import { BulletList, ListItem, OrderedList } from '@tiptap/extension-list';
import { Paragraph } from '@tiptap/extension-paragraph';
import { Text } from '@tiptap/extension-text';
import { UndoRedo } from '@tiptap/extensions';

import { FormattedBlockKind } from '@voyager/grpc-client';

import { joinLists, toggleLines } from './editorLists';

// Their own command wraps what is selected in one line, which cannot hold several paragraphs.
const BulletLines = BulletList.extend({
  addCommands() {
    return { toggleBulletList: () => toggleLines(FormattedBlockKind.BULLET_ITEM) };
  },
});

const NumberedLines = OrderedList.extend({
  addCommands() {
    return { toggleOrderedList: () => toggleLines(FormattedBlockKind.NUMBERED_ITEM) };
  },
});

const FlatListItem = ListItem.extend({
  // No list in a list.
  content: 'paragraph',
  // Without the Tab key, which would nest the line: it leaves the editor, as in any field.
  addKeyboardShortcuts() {
    return { Enter: () => this.editor.commands.splitListItem(this.name) };
  },
});

// A line break in a block does not exist: Shift+Enter does what Enter does.
const LineBreaks = Extension.create({
  name: 'lineBreaks',
  addKeyboardShortcuts() {
    return { 'Shift-Enter': () => this.editor.commands.enter() };
  },
});

const JoinedLists = Extension.create({
  name: 'joinedLists',
  addProseMirrorPlugins() {
    return [joinLists];
  },
});

export const editorExtensions = [
  Document,
  Paragraph,
  Text,
  Bold,
  Italic,
  BulletLines,
  NumberedLines,
  FlatListItem,
  JoinedLists,
  LineBreaks,
  UndoRedo,
];
