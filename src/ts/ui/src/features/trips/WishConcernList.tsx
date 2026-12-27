// The concerns of a wish, each with what it says and who raised it (spec of the draft, "Les réserves", rule 3).
import { Caption1 } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { WishConcernKind, type WishConcern } from '@voyager/grpc-client';

import { useMemberName } from './useMemberName';

export interface WishConcernListProps {
  readonly concerns: readonly WishConcern[];
  readonly className?: string;
}

export function WishConcernList({ concerns, className }: WishConcernListProps) {
  const { l10n } = useLocalization();
  const memberName = useMemberName();
  const authorName = useMemberName('wishes-written-by-former-member');

  const textOf = (concern: WishConcern): string => {
    const member = { isMe: concern.raisedByMe, name: concern.memberName };
    switch (concern.kind) {
      case WishConcernKind.QUESTION:
        return l10n.getString('wishes-concern-question', { member: authorName(member), text: concern.text });
      case WishConcernKind.CONDITION:
        return l10n.getString('wishes-concern-condition', { member: memberName(member), text: concern.text });
      default:
        // A newer server may know other concerns: this version shows them without saying where they come from.
        return l10n.getString('wishes-concern-other', { member: memberName(member), text: concern.text });
    }
  };

  return (
    <ul className={className}>
      {concerns.map((concern, index) => (
        // The place as a key: two concerns may say the same, and the list is drawn from the server's as it is.
        <li key={index}>
          <Caption1>{textOf(concern)}</Caption1>
        </li>
      ))}
    </ul>
  );
}
