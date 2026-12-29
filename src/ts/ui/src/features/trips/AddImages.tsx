// Where a member adds images to a wish: files they choose, or an image they paste (spec
// docs/specs/projet-images-et-pieces-jointes.md, "Les images", rules 2 to 4).
import { Field } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect } from 'react';

import type { ChosenFile } from './useImageUploads';

// The name the browser gives to an image copied from a page or a screen, which tells the user nothing.
const COPIED_IMAGE_NAME = 'image.png';

// HEIC too: the user can choose such a photo, and reads how to get it as a JPEG.
const SHOWN_TYPES = 'image/jpeg,image/png,image/webp,.heic,.heif';

export interface AddImagesProps {
  readonly onAdd: (files: readonly ChosenFile[]) => void;
}

export function AddImages({ onAdd }: AddImagesProps) {
  const { l10n } = useLocalization();

  // Anywhere in the dialog, which has no text to write while this is shown.
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      const files = [...(event.clipboardData?.files ?? [])];
      if (files.length > 0) {
        event.preventDefault();
        onAdd(
          files.map((file) => ({
            file,
            name: file.name === COPIED_IMAGE_NAME ? l10n.getString('wishes-image-pasted') : file.name,
          })),
        );
      }
    };
    document.addEventListener('paste', paste);
    return () => {
      document.removeEventListener('paste', paste);
    };
  }, [l10n, onAdd]);

  return (
    <Field label={l10n.getString('wishes-images-add')} hint={l10n.getString('wishes-images-add-hint')}>
      {(fieldProps) => (
        <input
          {...fieldProps}
          type="file"
          multiple
          accept={SHOWN_TYPES}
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
