// Where a member chooses files to add to a wish or to a trip, images or PDF files.
import { Field } from '@fluentui/react-components';

import type { ChosenFile } from './useStagedFiles';

export interface ChooseFilesProps {
  readonly label: string;
  readonly hint: string;
  /** The types the window of the system shows first; the user may still choose any other. */
  readonly shownTypes: string;
  /** One file at a time. */
  readonly isSingle?: boolean;
  /** Nothing can be chosen now. */
  readonly isDisabled?: boolean;
  readonly onAdd: (files: readonly ChosenFile[]) => void;
}

export function ChooseFiles({
  label,
  hint,
  shownTypes,
  isSingle = false,
  isDisabled = false,
  onAdd,
}: ChooseFilesProps) {
  return (
    <Field label={label} hint={hint}>
      {(fieldProps) => (
        <input
          {...fieldProps}
          type="file"
          multiple={!isSingle}
          disabled={isDisabled}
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
