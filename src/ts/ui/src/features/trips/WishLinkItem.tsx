// A link of a wish, on its page: where it leads, who added it and when, and its correction (spec of the details of a wish,
// "Les liens").
import { Button, Caption1, Caption1Strong, Link } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef, useState } from 'react';

import type { WishLink } from '@voyager/grpc-client';

import { RemoveItemButton } from './RemoveItemButton';
import { useTripsStyles } from './styles';
import type { WishPageWork } from './useWishPage';
import { useWrittenBy } from './useWrittenBy';
import { isToBeRemoved } from './wishEdits';
import { WishLinkFields } from './WishLinkFields';
import { WishItemPart } from './WishPart';

export interface WishLinkItemProps {
  readonly work: WishPageWork;
  readonly link: WishLink;
}

export function WishLinkItem({ work, link }: WishLinkItemProps) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const writtenBy = useWrittenBy();
  const { linkId } = link;
  const correction = work.edits.items.links.get(linkId)?.wanted;
  // The fields are open from the moment the user asks for them, with or without a change yet.
  const [isOpen, setIsOpen] = useState(false);
  const [generation, setGeneration] = useState(work.generation);
  if (generation !== work.generation) {
    setGeneration(work.generation);
    setIsOpen(false);
  }
  const isRemoved = isToBeRemoved(work.edits, 'links', linkId);
  const isCorrected = !isRemoved && (isOpen || correction !== undefined);
  const addressField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isOpen) {
      addressField.current?.focus();
    }
  }, [isOpen]);

  const shownName = link.name === '' ? link.address : link.name;
  return (
    <li className={styles.framedItem} aria-label={shownName}>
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
      <WishItemPart
        work={work}
        kind="links"
        id={linkId}
        now={link.name === '' ? link.address : `${link.name} (${link.address})`}
      >
        {isCorrected && (
          <WishLinkFields
            values={correction ?? link}
            addressField={addressField}
            onChange={({ address, name }) => {
              work.editItem('links', linkId, { address, name });
            }}
          />
        )}
      </WishItemPart>
      <div className={styles.row}>
        {!isRemoved && (
          <Button
            size="small"
            aria-expanded={isCorrected}
            onClick={() => {
              if (isCorrected) {
                work.forgetItem('links', linkId);
              }
              setIsOpen(!isCorrected);
            }}
          >
            {l10n.getString(isCorrected ? 'wishes-link-correct-not' : 'wishes-link-correct')}
          </Button>
        )}
        <RemoveItemButton work={work} kind="links" id={linkId} removeLabel={l10n.getString('wishes-link-remove')} />
      </div>
    </li>
  );
}
