// Where a member adds images to a wish: files they choose, or an image they paste (spec
// docs/specs/projet-images-et-pieces-jointes.md, "Les images", rules 2 to 4).
import { useLocalization } from '@fluent/react';
import { useEffect } from 'react';

import { ChooseFiles } from './ChooseFiles';
import type { ChosenFile } from './useStagedFiles';

// The name the browser gives to an image copied from a page or a screen, which tells the user nothing.
const COPIED_IMAGE_NAME = 'image.png';

// HEIC too: the user can choose such a photo, and reads how to get it as a JPEG.
const SHOWN_TYPES = 'image/jpeg,image/png,image/webp,.heic,.heif';

export interface AddImagesProps {
  /** Whether an image can be pasted now: not behind another tab, nor while the page is saved. */
  readonly canPaste: boolean;
  readonly onAdd: (files: readonly ChosenFile[]) => void;
}

/** Whether what is pasted goes where the user writes: a text, or anything in a dialog over the page. */
function isForAnotherPlace({ target, clipboardData }: ClipboardEvent): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.closest('[role="dialog"], [role="alertdialog"]') !== null ||
    // Word gives its text as an image too.
    (target.closest('input, textarea, [contenteditable="true"]') !== null &&
      clipboardData?.types.includes('text/plain') === true)
  );
}

export function AddImages({ canPaste, onAdd }: AddImagesProps) {
  const { l10n } = useLocalization();

  // Anywhere on the page.
  useEffect(() => {
    if (!canPaste) {
      return undefined;
    }
    const paste = (event: ClipboardEvent) => {
      const files = [...(event.clipboardData?.files ?? [])];
      if (files.length > 0 && !isForAnotherPlace(event)) {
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
  }, [canPaste, l10n, onAdd]);

  return (
    <ChooseFiles
      label={l10n.getString('wishes-images-add')}
      hint={l10n.getString('wishes-images-add-hint')}
      shownTypes={SHOWN_TYPES}
      onAdd={onAdd}
    />
  );
}
