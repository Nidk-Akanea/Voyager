// A link of a wish: where it leads, who added it and when, and what a member may do with it (spec of the details of a
// wish, "Les liens").
import { Button, Caption1, Caption1Strong, Link } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { WishLink } from '@voyager/grpc-client';

import { CorrectLinkForm } from './CorrectLinkForm';
import { FailureBar } from './FailureBar';
import { ItemRemovalConfirmation } from './ItemRemovalConfirmation';
import { useTripsStyles } from './styles';
import { useWrittenBy } from './useWrittenBy';
import type { LinkDraft, LinkValues } from './wishLinksApi';

export interface WishLinkItemProps {
  readonly link: WishLink;
  /** The user is already correcting or removing a link, this one or another. */
  readonly busy: boolean;
  /** What the user is doing with this link. */
  readonly draft: LinkDraft | undefined;
  readonly pending: boolean;
  /** The failure of the last change of this link. */
  readonly error: unknown;
  readonly onDraft: (kind: LinkDraft['kind']) => void;
  readonly onCancelDraft: () => void;
  /** Whether the correction holds something typed that was not sent. */
  readonly onUnsentChange: (unsent: boolean) => void;
  readonly onCorrect: (values: LinkValues) => void;
  readonly onRemove: () => void;
}

export function WishLinkItem({
  link,
  busy,
  draft,
  pending,
  error,
  onDraft,
  onCancelDraft,
  onUnsentChange,
  onCorrect,
  onRemove,
}: WishLinkItemProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const writtenBy = useWrittenBy();
  const shownName = link.name === '' ? link.address : link.name;

  return (
    <li className={styles.framedItem} aria-label={shownName} data-item-id={link.linkId} tabIndex={-1}>
      <div>
        {/* The app opens it in the browser of the user (externalLinks.ts of the desktop app). */}
        <Link href={link.address} target="_blank" rel="noreferrer">
          {shownName}
        </Link>
      </div>
      {/* Always there: the name may say anything. */}
      <Caption1Strong>{l10n.getString('wishes-link-site', { site: link.site })}</Caption1Strong>
      <Caption1>
        {writtenBy({ isMe: link.addedByMe, name: link.authorName, writtenAt: link.addedAt, isEdited: false })}
      </Caption1>
      <FailureBar error={error} />
      {draft?.kind === 'correct' && (
        <CorrectLinkForm
          link={draft.link}
          pending={pending}
          onUnsentChange={onUnsentChange}
          onCorrect={onCorrect}
          onCancel={onCancelDraft}
        />
      )}
      {draft?.kind === 'remove' && (
        <ItemRemovalConfirmation
          warning={l10n.getString('wishes-link-remove-warning')}
          confirmLabel={l10n.getString('wishes-link-remove-confirm')}
          pending={pending}
          onConfirm={onRemove}
          onCancel={onCancelDraft}
        />
      )}
      {!busy && (
        <div className={styles.row}>
          <Button
            size="small"
            disabledFocusable={pending}
            onClick={() => {
              onDraft('correct');
            }}
          >
            {l10n.getString('wishes-link-correct')}
          </Button>
          <Button
            size="small"
            disabledFocusable={pending}
            onClick={() => {
              onDraft('remove');
            }}
          >
            {l10n.getString('wishes-link-remove')}
          </Button>
        </div>
      )}
    </li>
  );
}
