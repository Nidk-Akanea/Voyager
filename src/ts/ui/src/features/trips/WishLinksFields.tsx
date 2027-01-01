// The links of a wish, on its page: any member adds, corrects and removes them (spec of the details of a wish, "Les liens").
import { Button, Caption1, mergeClasses } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef, useState } from 'react';

import { LostItemEdits } from './LostItemEdits';
import { newId } from './newId';
import { useTripsStyles } from './styles';
import type { WishPageWork } from './useWishPage';
import { WishLinkFields } from './WishLinkFields';
import { WishLinkItem } from './WishLinkItem';
import { WishItemPart } from './WishPart';

export function WishLinksFields({ work }: { readonly work: WishPageWork }) {
  const styles = useTripsStyles();
  const { l10n } = useLocalization();
  const { wish, edits } = work;
  const addButton = useRef<HTMLButtonElement>(null);
  // The link the user just started: they write its address at once.
  const [started, setStarted] = useState('');
  const startedField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    startedField.current?.focus();
  }, [started]);

  const added = [...edits.items.links].filter(([, { read }]) => read === undefined);

  return (
    <>
      <Caption1>{l10n.getString('wishes-links-intro')}</Caption1>
      <LostItemEdits work={work} kind="links" />
      {wish.links.length > 0 && (
        <ul className={mergeClasses(styles.list, styles.spacedList)} aria-label={l10n.getString('wishes-links')}>
          {wish.links.map((link) => (
            <WishLinkItem key={link.linkId} work={work} link={link} />
          ))}
        </ul>
      )}
      {added.map(([linkId, { wanted }]) => (
        <div key={linkId} role="group" className={styles.framedItem} aria-label={l10n.getString('wishes-link-new')}>
          <WishItemPart work={work} kind="links" id={linkId} now={undefined}>
            <WishLinkFields
              values={wanted ?? { address: '', name: '' }}
              addressField={linkId === started ? startedField : undefined}
              onChange={(values) => {
                work.editItem('links', linkId, values);
              }}
            />
          </WishItemPart>
          <div>
            <Button
              size="small"
              onClick={() => {
                work.forgetItem('links', linkId);
                addButton.current?.focus();
              }}
            >
              {l10n.getString('wishes-link-give-up')}
            </Button>
          </div>
        </div>
      ))}
      <div>
        <Button
          ref={addButton}
          onClick={() => {
            const linkId = newId();
            work.editItem('links', linkId, { address: '', name: '' });
            setStarted(linkId);
          }}
        >
          {l10n.getString('wishes-link-add')}
        </Button>
      </div>
    </>
  );
}
