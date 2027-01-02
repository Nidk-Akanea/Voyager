// The button of the menu of a wish, on its card.
import { Button, Menu, MenuList, MenuPopover, MenuTrigger, Tooltip } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState } from 'react';

import { MoreIcon } from '../../components/icons';
import { WishMenuItems, type WishMenuItemsProps } from './WishMenuItems';

export interface WishCardMenuProps extends WishMenuItemsProps {
  readonly className?: string;
}

export function WishCardMenu({ className, ...items }: WishCardMenuProps) {
  const { l10n } = useLocalization();
  const [isOpen, setIsOpen] = useState(false);
  const [isPointedAt, setIsPointedAt] = useState(false);
  return (
    <Menu
      open={isOpen}
      onOpenChange={(_, data) => {
        setIsOpen(data.open);
        // The tooltip says nothing once it is not shown: it would come back with the menu closed, the pointer elsewhere.
        setIsPointedAt(false);
      }}
      positioning={{ autoSize: true }}
    >
      <MenuTrigger disableButtonEnhancement>
        {/* Not over the open menu: the Escape key would close the tooltip first, and the menu only once pressed again. */}
        <Tooltip
          content={l10n.getString('wishes-more')}
          relationship="label"
          visible={isPointedAt && !isOpen}
          onVisibleChange={(_, data) => {
            setIsPointedAt(data.visible);
          }}
        >
          <Button className={className} appearance="subtle" shape="circular" icon={<MoreIcon />} />
        </Tooltip>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          <WishMenuItems {...items} />
        </MenuList>
      </MenuPopover>
    </Menu>
  );
}
