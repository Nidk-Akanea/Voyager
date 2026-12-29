// The buttons of the editor of formatted texts: what is on where the user writes shows as pressed. Each says its keyboard
// shortcut.
import {
  makeStyles,
  tokens,
  Toolbar,
  ToolbarButton,
  ToolbarDivider,
  ToolbarToggleButton,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEditorState, type Editor } from '@tiptap/react';

const useStyles = makeStyles({
  // As the toggles beside them.
  step: { fontWeight: tokens.fontWeightRegular },
});

const FORMATS = [
  { name: 'bold', toggle: 'toggleBold', messageId: 'formatted-text-bold' },
  { name: 'italic', toggle: 'toggleItalic', messageId: 'formatted-text-italic' },
  { name: 'bulletList', toggle: 'toggleBulletList', messageId: 'formatted-text-bullets' },
  { name: 'orderedList', toggle: 'toggleOrderedList', messageId: 'formatted-text-numbers' },
] as const;

const STEPS = [
  { name: 'undo', messageId: 'formatted-text-undo' },
  { name: 'redo', messageId: 'formatted-text-redo' },
] as const;

export interface FormattedTextToolbarProps {
  readonly editor: Editor;
  readonly disabled: boolean;
}

export function FormattedTextToolbar({ editor, disabled }: FormattedTextToolbarProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const { on, possible } = useEditorState({
    editor,
    selector: () => ({
      on: FORMATS.map(({ name }) => name).filter((name) => editor.isActive(name)),
      possible: STEPS.map(({ name }) => name).filter((name) => editor.can()[name]()),
    }),
  });

  return (
    <Toolbar size="small" aria-label={l10n.getString('formatted-text-toolbar')} checkedValues={{ format: on }}>
      {FORMATS.map(({ name, toggle, messageId }) => (
        <ToolbarToggleButton
          key={name}
          name="format"
          value={name}
          disabledFocusable={disabled}
          title={l10n.getString(`${messageId}-shortcut`)}
          onClick={() => {
            editor.chain().focus()[toggle]().run();
          }}
        >
          {l10n.getString(messageId)}
        </ToolbarToggleButton>
      ))}
      <ToolbarDivider />
      {STEPS.map(({ name, messageId }) => (
        <ToolbarButton
          className={styles.step}
          key={name}
          title={l10n.getString(`${messageId}-shortcut`)}
          disabledFocusable={disabled || !possible.includes(name)}
          onClick={() => {
            editor.chain().focus()[name]().run();
          }}
        >
          {l10n.getString(messageId)}
        </ToolbarButton>
      ))}
    </Toolbar>
  );
}
