// The editor of formatted texts. Only this folder knows Tiptap (eslint.config.js checks it): it is an input tool, and what
// is saved is ours (ADR-0022).
import { makeStyles, tokens } from '@fluentui/react-components';
import { Fragment, Slice } from '@tiptap/pm/model';
import { EditorContent, useEditor } from '@tiptap/react';
import { useEffect } from 'react';

import type { FormattedText } from '@voyager/grpc-client';

import { documentOf, readDocument } from './editorDocument';
import { editorExtensions } from './editorExtensions';
import { FormattedTextToolbar } from './FormattedTextToolbar';
import { cleanPastedHtml, linesOfPlainText } from './pastedText';

const useStyles = makeStyles({
  frame: {
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    ':focus-within': { borderBottomColor: tokens.colorCompoundBrandStroke },
  },
  writing: {
    '& [role="textbox"]': {
      minHeight: '160px',
      maxHeight: '45vh',
      overflowY: 'auto',
      padding: tokens.spacingHorizontalM,
      overflowWrap: 'anywhere',
      outlineStyle: 'none',
    },
    // As FormattedTextView shows them.
    '& p': { margin: 0 },
    '& ul, & ol': { margin: 0, paddingLeft: tokens.spacingHorizontalXXL },
  },
});

export interface FormattedTextEditorProps {
  /** What the text is, for screen readers. */
  readonly label: string;
  /** What it opens on. It then holds what is typed, whatever this becomes. */
  readonly start: FormattedText | undefined;
  /** What is typed cannot change, while it is sent. */
  readonly readOnly: boolean;
  readonly onChange: (text: FormattedText) => void;
  /** The hint of the field, which the Field around it gives. */
  readonly 'aria-describedby'?: string;
}

export function FormattedTextEditor({
  label,
  start,
  readOnly,
  onChange,
  'aria-describedby': describedBy,
}: FormattedTextEditorProps) {
  const styles = useStyles();
  const editor = useEditor({
    extensions: editorExtensions,
    content: documentOf(start),
    autofocus: 'end',
    // What is typed stays as typed: "2 * 15 * 3" is no italics.
    enableInputRules: false,
    enablePasteRules: false,
    coreExtensionOptions: { clipboardTextSerializer: { blockSeparator: '\n' } },
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
        'aria-describedby': describedBy ?? '',
      },
      transformPastedHTML: cleanPastedHtml,
      // Each line makes a paragraph, even an empty one.
      clipboardTextParser: (text, context, _plain, view) => {
        const { schema, storedMarks } = view.state;
        // With what the user just turned on, such as bold.
        const marks = storedMarks ?? context.marks();
        const paragraphs = linesOfPlainText(text.replace(/(?:\r\n?|\n)$/, '')).map((line) =>
          schema.node('paragraph', null, line === '' ? [] : [schema.text(line, marks)]),
        );
        return new Slice(Fragment.from(paragraphs), 1, 1);
      },
      // Nothing to keep, such as an image alone: what is selected stays.
      handlePaste: (_view, _event, slice) => slice.size === 0,
    },
    onUpdate: ({ editor: changed }) => {
      onChange(readDocument(changed.getJSON()));
    },
  });

  // Not an option above: the editor only reads it when it opens.
  useEffect(() => {
    editor.setEditable(!readOnly, false);
  }, [editor, readOnly]);

  return (
    <div className={styles.frame}>
      <FormattedTextToolbar editor={editor} disabled={readOnly} />
      <EditorContent className={styles.writing} editor={editor} />
    </div>
  );
}
