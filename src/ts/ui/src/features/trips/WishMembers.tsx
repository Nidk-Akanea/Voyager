// The members of the group on the card of a wish: full for those who agree, dashed for the others. Their names are read on
// hover and with the keyboard, and what they say on the page of the wish, which this opens (spec
// docs/specs/projet-page-du-voyage.md, "Les cartes", rule 5).
import { Avatar, Caption1, makeStyles, mergeClasses, tokens, Tooltip } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { MemberAgreement, WishAgreement } from '@voyager/grpc-client';

import { useTripsStyles } from './styles';
import { useAgreementText } from './useAgreementText';
import { useMemberNames } from './useMemberName';

/** The most members shown; the others are counted. */
const MOST_MEMBERS = 5;

const useStyles = makeStyles({
  members: {
    gap: tokens.spacingHorizontalXXS,
    alignSelf: 'flex-start',
    borderRadius: tokens.borderRadiusCircular,
    fontSize: tokens.fontSizeBase200,
  },
  // In place of the background and the color of Fluent UI: only an outline.
  notAgreeing: {
    backgroundColor: 'transparent',
    color: 'inherit',
    border: `${tokens.strokeWidthThin} dashed currentcolor`,
  },
});

export interface WishMembersProps {
  readonly agreement: WishAgreement;
  readonly size: 24 | 28;
  readonly onClick: () => void;
}

export function WishMembers({ agreement, size, onClick }: WishMembersProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const agreementText = useAgreementText();
  const memberNames = useMemberNames();
  const text = agreementText(agreement, 'wishes-agreement');
  const { byMember } = agreement;

  if (byMember.length === 0) {
    // A server older than the app gives only how many agree.
    return <Caption1>{text}</Caption1>;
  }

  const line = (messageId: string, members: readonly MemberAgreement[]) =>
    members.length === 0 ? null : (
      <div>
        {l10n.getString(messageId, {
          members: memberNames(members.map(({ isMe, memberName }) => ({ isMe, name: memberName }))),
        })}
      </div>
    );

  return (
    <Tooltip
      content={
        <>
          {line(
            'wishes-members-agreeing',
            byMember.filter(({ agrees }) => agrees),
          )}
          {line(
            'wishes-members-not-agreeing',
            byMember.filter(({ agrees }) => !agrees),
          )}
        </>
      }
      relationship="description"
    >
      <button
        type="button"
        className={mergeClasses(shared.bareButton, styles.members)}
        aria-label={text}
        onClick={onClick}
      >
        {byMember.slice(0, MOST_MEMBERS).map(({ memberName, agrees }, index) => {
          const part = { className: mergeClasses(!agrees && styles.notAgreeing) };
          return (
            // The place as a key: two members may have the same name, and the list is drawn from the server's as it is.
            <Avatar
              key={index}
              aria-hidden
              name={memberName}
              color="colorful"
              size={size}
              initials={part}
              icon={part}
            />
          );
        })}
        {byMember.length > MOST_MEMBERS && <span aria-hidden>+{byMember.length - MOST_MEMBERS}</span>}
      </button>
    </Tooltip>
  );
}
