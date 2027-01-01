// Chooses the type of the wish being noted, from the list of the six (spec docs/specs/projet-page-du-voyage.md, "Noter une
// envie", rules 2 and 3). Once one is chosen, the list also takes it away.
import {
  makeStyles,
  mergeClasses,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import type { ReactElement } from 'react';

import { WishKind } from '@voyager/grpc-client';

import { CHOSEN_KINDS, WISH_KIND_LOOKS } from './wishKindLooks';
import { WishKindIcon } from './WishKindIcon';

const useStyles = makeStyles({
  list: {
    // Round as its items, and the space around them.
    borderRadius: '28px',
    padding: tokens.spacingHorizontalS,
  },
  item: {
    maxWidth: 'none',
    padding: tokens.spacingHorizontalXS,
    paddingInlineEnd: tokens.spacingHorizontalL,
    borderRadius: tokens.borderRadiusCircular,
    fontSize: tokens.fontSizeBase400,
  },
  content: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    minHeight: '36px',
  },
  withoutIcon: {
    paddingInlineStart: tokens.spacingHorizontalM,
  },
});

export interface ChooseWishKindProps {
  readonly chosen: WishKind;
  readonly onChoose: (kind: WishKind) => void;
  /** The button that opens the list. */
  readonly children: ReactElement;
}

export function ChooseWishKind({ chosen, onChoose, children }: ChooseWishKindProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  return (
    <Menu positioning={{ align: 'end', offset: 12, autoSize: true }}>
      <MenuTrigger disableButtonEnhancement>{children}</MenuTrigger>
      <MenuPopover className={styles.list}>
        <MenuList hasIcons={false}>
          {CHOSEN_KINDS.map((kind) => (
            <MenuItem
              key={kind}
              className={styles.item}
              onClick={() => {
                onChoose(kind);
              }}
            >
              <span className={styles.content}>
                <WishKindIcon kind={kind} />
                {l10n.getString(WISH_KIND_LOOKS[kind].oneOfItMessageId)}
              </span>
            </MenuItem>
          ))}
          {chosen !== WishKind.UNSPECIFIED && (
            <MenuItem
              className={styles.item}
              onClick={() => {
                onChoose(WishKind.UNSPECIFIED);
              }}
            >
              <span className={mergeClasses(styles.content, styles.withoutIcon)}>
                {l10n.getString('wishes-new-without-kind')}
              </span>
            </MenuItem>
          )}
        </MenuList>
      </MenuPopover>
    </Menu>
  );
}
