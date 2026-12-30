// Where a member chooses files to add to a wish, images or PDF files.
import { Field } from '@fluentui/react-components';

import type { ChosenFile } from './useFileUploads';

export interface ChooseFilesProps {
  readonly label: string;
  readonly hint: string;
  /** The types the window of the system shows first; the user may still choose any other. */
  readonly shownTypes: string;
  readonly onAdd: (files: readonly ChosenFile[]) => void;
}

export function ChooseFiles({ label, hint, shownTypes, onAdd }: ChooseFilesProps) {
  return (
    <Field label={label} hint={hint}>
      {(fieldProps) => (
        <input
          {...fieldProps}
          type="file"
          multiple
          accept={shownTypes}
          onChange={(event) => {
            onAdd([...(event.target.files ?? [])].map((file) => ({ file, name: file.name })));
            // So that the same file can be chosen again.
            event.target.value = '';
          }}
        />
      )}
    </Field>
  );
}
