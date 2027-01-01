// The note of a wish, on its page (spec docs/specs/projet-details-d-une-envie.md, "La note mise en forme").
import { Field } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { FormattedTextField } from '../../components/formattedText/FormattedTextField';
import { FormattedTextView } from '../../components/formattedText/FormattedTextView';
import type { WishPageWork } from './useWishPage';
import { currentPart, shownPart } from './wishEdits';
import { WishPart } from './WishPart';

export function WishNoteField({ work }: { readonly work: WishPageWork }) {
  const { l10n } = useLocalization();
  const { wish, edits } = work;
  const now = currentPart(wish, 'note');
  // The editor holds what is typed: another one starts when the note it opened on is no longer the one to change.
  const start = edits.parts.note?.read ?? now;
  return (
    <WishPart
      work={work}
      name="note"
      now={wish.formattedNote === undefined ? undefined : <FormattedTextView text={wish.formattedNote} />}
    >
      <Field label={l10n.getString('wishes-note')} hint={l10n.getString('wishes-note-hint')}>
        <FormattedTextField
          key={`${String(start.version)}-${String(work.generation)}`}
          label={l10n.getString('wishes-note')}
          start={shownPart(wish, edits, 'note').text}
          readOnly={work.isSaving}
          onChange={(text) => {
            work.edit('note', { text, version: now.version });
          }}
        />
      </Field>
    </WishPart>
  );
}
