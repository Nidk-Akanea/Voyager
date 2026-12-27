// Asks before selecting a wish that is not ready, and says what it lacks (spec of the draft, "L'accord du groupe",
// rule 6): the group may select it all the same.
import { Body1 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { WishKind, WishStatus } from '@voyager/grpc-client';

import { ConfirmMoveDialog, type MoveDialogProps } from './ConfirmMoveDialog';
import { WishAgreementText } from './WishAgreementText';
import { WishConcernList } from './WishConcernList';
import { mustConfirm } from './wishStanding';

export function SelectWishDialog(props: MoveDialogProps) {
  const { wish, reading, readError } = props;
  const { l10n } = useLocalization();
  // Decided by another member meanwhile: what it lacks no longer matters, and the refusal of the server says the rest.
  const isWorkedOn = wish.status === WishStatus.TO_WORK_ON;
  const isMissingSomething = isWorkedOn && !wish.isReadyToSelect;
  // What was missing came while the dialog was open: said only of a board that could be read again.
  const becameReady = isWorkedOn && !isMissingSomething && !reading && readError === null;

  return (
    <ConfirmMoveDialog
      {...props}
      status={WishStatus.SELECTED}
      title={l10n.getString('wishes-select-title', { text: wish.text })}
      confirmLabel={l10n.getString('wishes-select')}
      hasReason={mustConfirm(wish, WishStatus.SELECTED)}
    >
      {isMissingSomething && (
        <>
          <Body1 as="p" block>
            {l10n.getString('wishes-select-not-ready')}
          </Body1>
          <ul>
            {wish.agreement?.isReached === false && (
              <li>
                <WishAgreementText agreement={wish.agreement} messageId="wishes-select-not-agreed" />
              </li>
            )}
            {wish.kind === WishKind.UNSPECIFIED && <li>{l10n.getString('wishes-select-without-kind')}</li>}
            {wish.concerns.length > 0 && (
              <li>
                {l10n.getString('wishes-concerns', { count: wish.concerns.length })}
                <WishConcernList concerns={wish.concerns} />
              </li>
            )}
          </ul>
        </>
      )}
      {becameReady && (
        <Body1 as="p" block>
          {l10n.getString('wishes-select-ready')}
        </Body1>
      )}
      {isWorkedOn && (
        <Body1 as="p" block>
          {l10n.getString('wishes-select-keeps')}
        </Body1>
      )}
    </ConfirmMoveDialog>
  );
}
