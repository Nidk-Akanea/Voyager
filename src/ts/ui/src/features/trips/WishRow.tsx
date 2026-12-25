// A wish in the list: its text, its type, its note, who noted it, and what a member may do with it.
import {
  Badge,
  Body1,
  Button,
  Caption1,
  makeStyles,
  Menu,
  MenuButton,
  MenuDivider,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import type { ReactNode } from 'react';

import type { Wish } from '@voyager/grpc-client';

import { useNotedBy } from './useNotedBy';
import type { WishArrangement } from './wishesApi';
import { isAttachable, kindMessageId } from './wishKinds';

const useStyles = makeStyles({
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    paddingBlock: tokens.spacingVerticalS,
  },
  text: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minWidth: 0,
    // A long link in a note breaks instead of pushing the buttons out of the page.
    overflowWrap: 'anywhere',
  },
  note: {
    whiteSpace: 'pre-line',
  },
  actions: {
    display: 'flex',
    flexShrink: 0,
    gap: tokens.spacingHorizontalS,
  },
});

/** The id of the "Change" button of a wish, where the focus comes back once something was done with the wish. */
export function changeButtonId(wishId: string): string {
  return `wish-change-${wishId}`;
}

export interface WishRowProps {
  readonly wish: Wish;
  /** Its place in its own list, from 0. */
  readonly position: number;
  /** How many wishes that list has. */
  readonly count: number;
  /** The destinations of the trip, to attach it to one. */
  readonly destinations: readonly Wish[];
  /** The list is changing: no other move until it is read again. */
  readonly arranging: boolean;
  readonly onArrange: (arrangement: WishArrangement) => void;
  readonly onChange: () => void;
  readonly onDelete: () => void;
  /** The wishes attached to it, for a destination. */
  readonly children?: ReactNode;
}

export function WishRow({
  wish,
  position,
  count,
  destinations,
  arranging,
  onArrange,
  onChange,
  onDelete,
  children,
}: WishRowProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const notedBy = useNotedBy(wish);
  const { wishId } = wish;
  const isFirst = position === 0;
  const isLast = position === count - 1;
  const otherDestinations = isAttachable(wish.kind)
    ? destinations.filter((destination) => destination.wishId !== wish.destinationId)
    : [];
  const moveTo = (newPosition: number) => {
    onArrange({ kind: 'move', wishId, position: newPosition });
  };

  return (
    <li aria-label={wish.text}>
      <div className={styles.row}>
        <div className={styles.text}>
          <Body1>
            {wish.text} <Badge appearance="tint">{l10n.getString(kindMessageId(wish.kind))}</Badge>
          </Body1>
          {wish.note !== '' && <Caption1 className={styles.note}>{wish.note}</Caption1>}
          <Caption1>{notedBy}</Caption1>
        </div>
        <div className={styles.actions}>
          {/* Focusable while they wait: the user presses the same button several times to move a wish further. */}
          <Button
            aria-label={l10n.getString('wishes-move-up')}
            title={l10n.getString('wishes-move-up')}
            icon={<span>↑</span>}
            disabledFocusable={arranging || isFirst}
            onClick={() => {
              moveTo(position - 1);
            }}
          />
          <Button
            aria-label={l10n.getString('wishes-move-down')}
            title={l10n.getString('wishes-move-down')}
            icon={<span>↓</span>}
            disabledFocusable={arranging || isLast}
            onClick={() => {
              moveTo(position + 1);
            }}
          />
          <Button id={changeButtonId(wishId)} onClick={onChange}>
            {l10n.getString('trips-change')}
          </Button>
          <Menu positioning={{ autoSize: true }}>
            <MenuTrigger disableButtonEnhancement>
              <MenuButton>{l10n.getString('wishes-more')}</MenuButton>
            </MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItem
                  disabled={arranging || isFirst}
                  onClick={() => {
                    moveTo(0);
                  }}
                >
                  {l10n.getString('wishes-move-first')}
                </MenuItem>
                <MenuItem
                  disabled={arranging || isLast}
                  onClick={() => {
                    moveTo(count - 1);
                  }}
                >
                  {l10n.getString('wishes-move-last')}
                </MenuItem>
                {wish.destinationId !== '' && (
                  <MenuItem
                    disabled={arranging}
                    onClick={() => {
                      onArrange({ kind: 'detach', wishId });
                    }}
                  >
                    {l10n.getString('wishes-detach')}
                  </MenuItem>
                )}
                <MenuItem onClick={onDelete}>{l10n.getString('trips-delete')}</MenuItem>
                {/* Last: a trip may have many destinations. */}
                {otherDestinations.length > 0 && <MenuDivider />}
                {otherDestinations.map((destination) => (
                  <MenuItem
                    key={destination.wishId}
                    disabled={arranging}
                    onClick={() => {
                      onArrange({ kind: 'attach', wishId, destinationId: destination.wishId });
                    }}
                  >
                    {l10n.getString('wishes-attach-to', { destination: destination.text })}
                  </MenuItem>
                ))}
              </MenuList>
            </MenuPopover>
          </Menu>
        </div>
      </div>
      {children}
    </li>
  );
}
