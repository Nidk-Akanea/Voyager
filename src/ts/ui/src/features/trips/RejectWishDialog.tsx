// Asks before rejecting a wish some members cannot do without, and names them (spec of the board, "L'avis", rule 8), or
// one enough members agree with, and says how many (spec of the draft, "L'accord du groupe", rule 7).
import { Body1 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { WishStatus } from '@voyager/grpc-client';

import { ConfirmMoveDialog, type MoveDialogProps } from './ConfirmMoveDialog';
import { giverOf, useMemberName } from './useMemberName';
import { WishAgreementText } from './WishAgreementText';
import { mustConfirm, mustHaveOpinions } from './wishStanding';

export function RejectWishDialog(props: MoveDialogProps) {
  const { wish } = props;
  const { l10n } = useLocalization();
  const memberName = useMemberName();
  const members = mustHaveOpinions(wish);

  return (
    <ConfirmMoveDialog
      {...props}
      status={WishStatus.REJECTED}
      title={l10n.getString('wishes-reject-title', { text: wish.text })}
      confirmLabel={l10n.getString('wishes-reject')}
      hasReason={mustConfirm(wish, WishStatus.REJECTED)}
    >
      {members.length > 0 && (
        <>
          <Body1 as="p" block>
            {l10n.getString('wishes-reject-must-have')}
          </Body1>
          <ul>
            {members.map((opinion, index) => (
              <li key={index}>{memberName(giverOf(opinion))}</li>
            ))}
          </ul>
        </>
      )}
      {wish.agreement?.isReached === true && (
        <Body1 as="p" block>
          <WishAgreementText agreement={wish.agreement} messageId="wishes-reject-agreed" />
        </Body1>
      )}
      <Body1 as="p" block>
        {l10n.getString('wishes-reject-keeps')}
      </Body1>
    </ConfirmMoveDialog>
  );
}
