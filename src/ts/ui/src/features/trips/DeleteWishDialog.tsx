// Deletes a wish for good, after a warning that names the wishes it detaches (spec of the wishes, "Supprimer", rule 1).
import { Body1 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { Wish } from '@voyager/grpc-client';

import { ConfirmDialog } from './ConfirmDialog';
import { useDeleteWish } from './wishesApi';
import { hasTiming } from './wishTiming';
import { WishTexts } from './WishTexts';

export interface DeleteWishDialogProps {
  readonly wish: Wish;
  /** The wishes attached to it now. */
  readonly attached: readonly Wish[];
  readonly onDeleted: () => void;
  readonly onCancel: () => void;
}

export function DeleteWishDialog({ wish, attached, onDeleted, onCancel }: DeleteWishDialogProps) {
  const { l10n } = useLocalization();
  const remove = useDeleteWish(wish.tripId);
  return (
    <ConfirmDialog
      title={l10n.getString('wishes-delete-title', { text: wish.text })}
      confirmLabel={l10n.getString('trips-delete')}
      pending={remove.isPending}
      error={remove.error}
      onConfirm={() => {
        remove.mutate(wish.wishId, { onSuccess: onDeleted });
      }}
      onCancel={onCancel}
    >
      <Body1 as="p">{l10n.getString('wishes-delete-warning')}</Body1>
      {wish.formattedNote !== undefined && <Body1 as="p">{l10n.getString('wishes-delete-note')}</Body1>}
      {wish.position !== undefined && <Body1 as="p">{l10n.getString('wishes-delete-position')}</Body1>}
      {hasTiming(wish) && <Body1 as="p">{l10n.getString('wishes-delete-timing')}</Body1>}
      {wish.links.length > 0 && <Body1 as="p">{l10n.getString('wishes-delete-links')}</Body1>}
      {wish.images.length > 0 && <Body1 as="p">{l10n.getString('wishes-delete-images')}</Body1>}
      {wish.attachments.length > 0 && <Body1 as="p">{l10n.getString('wishes-delete-attachments')}</Body1>}
      {wish.opinions.length > 0 && <Body1 as="p">{l10n.getString('wishes-delete-opinions')}</Body1>}
      {wish.questions.length > 0 && <Body1 as="p">{l10n.getString('wishes-delete-questions')}</Body1>}
      {attached.length > 0 && (
        <>
          <Body1 as="p">{l10n.getString('wishes-delete-detaches-attached')}</Body1>
          <WishTexts wishes={attached} />
        </>
      )}
    </ConfirmDialog>
  );
}
