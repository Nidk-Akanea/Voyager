// The links of a wish to web pages: any member adds, corrects and removes them, whatever the type and the status of the
// wish (spec docs/specs/projet-details-d-une-envie.md, "Les liens").
import { mergeClasses } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useRef, useState } from 'react';

import type { Wish } from '@voyager/grpc-client';

import { AddLinkForm } from './AddLinkForm';
import { useTripsStyles } from './styles';
import { useReturnToItem } from './useReturnToItem';
import { WishItemsDialog } from './WishItemsDialog';
import { WishLinkItem } from './WishLinkItem';
import { useChangeLink, type LinkChange, type LinkDraft } from './wishLinksApi';

export interface WishLinksDialogProps {
  /** The wish as it is now: the dialog follows what the other members do. */
  readonly wish: Wish;
  /** Why the board could not be read again, such as after a change that was done all the same; null otherwise. */
  readonly readError: unknown;
  readonly onReadAgain: () => void;
  readonly onClose: () => void;
}

export function WishLinksDialog({ wish, readError, onReadAgain, onClose }: WishLinksDialogProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  // One change at a time, whatever the link: its failure shows where it was asked for.
  const change = useChangeLink(wish.tripId);
  // One link at a time besides the new one, so that nothing typed is lost by starting another.
  const [draft, setDraft] = useState<LinkDraft>();
  // What is typed and not sent. Not a state: only leaving needs it.
  const unsent = useRef({ link: false, draft: false });
  const { list, closeButton, returnTo } = useReturnToItem(wish.links);

  // A link removed by another member while the user corrects it stays until they are done: what they typed is not lost.
  const links =
    draft === undefined || wish.links.some((link) => link.linkId === draft.link.linkId)
      ? wish.links
      : [...wish.links, draft.link];

  const send = (value: LinkChange, onSuccess?: () => void, onError?: (error: unknown) => void) => {
    if (change.isPending) {
      return;
    }
    change.mutate(value, { onSuccess, onError });
  };
  const errorOf = (linkId: string) =>
    change.variables?.kind !== 'add' && change.variables?.linkId === linkId ? change.error : null;
  const stopDraft = (linkId: string) => {
    unsent.current.draft = false;
    setDraft(undefined);
    returnTo({ itemId: linkId });
  };
  const cancelDraft = (linkId: string) => {
    change.reset();
    stopDraft(linkId);
  };

  return (
    <WishItemsDialog
      title={l10n.getString('wishes-links-title', { text: wish.text })}
      intro={l10n.getString('wishes-links-intro')}
      readError={readError}
      onReadAgain={onReadAgain}
      pending={change.isPending}
      hasUnsent={() => unsent.current.link || unsent.current.draft}
      onCancelRemoval={
        draft?.kind === 'remove'
          ? () => {
              cancelDraft(draft.link.linkId);
            }
          : undefined
      }
      closeButton={closeButton}
      onStay={(element) => {
        returnTo({ element });
      }}
      onClose={onClose}
    >
      {links.length > 0 && (
        <ul
          ref={list}
          className={mergeClasses(styles.list, styles.spacedList)}
          aria-label={l10n.getString('wishes-links')}
        >
          {links.map((link) => (
            <WishLinkItem
              key={link.linkId}
              link={link}
              busy={draft !== undefined}
              draft={draft?.link.linkId === link.linkId ? draft : undefined}
              pending={change.isPending}
              error={errorOf(link.linkId)}
              onDraft={(kind) => {
                // The failure of something else has nothing to say about what the user starts.
                change.reset();
                setDraft({ kind, link });
              }}
              onCancelDraft={() => {
                cancelDraft(link.linkId);
              }}
              onUnsentChange={(isUnsent) => {
                unsent.current.draft = isUnsent;
              }}
              onCorrect={(values) => {
                send({ kind: 'correct', wishId: wish.wishId, linkId: link.linkId, values }, () => {
                  stopDraft(link.linkId);
                });
              }}
              onRemove={() => {
                send({ kind: 'remove', wishId: wish.wishId, linkId: link.linkId }, () => {
                  stopDraft(link.linkId);
                });
              }}
            />
          ))}
        </ul>
      )}
      <AddLinkForm
        pending={change.isPending}
        error={change.variables?.kind === 'add' ? change.error : null}
        onUnsentChange={(isUnsent) => {
          unsent.current.link = isUnsent;
        }}
        onAdd={(linkId, values, onSuccess, onError) => {
          send({ kind: 'add', wishId: wish.wishId, linkId, values }, onSuccess, onError);
        }}
      />
    </WishItemsDialog>
  );
}
