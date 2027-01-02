// A member who gave an opinion, asked a question or set a condition, as the user reads it.
import { useLocalization } from '@fluent/react';

import type { WishOpinion } from '@voyager/grpc-client';

import { useAppContext } from '../../app/appContext';

/** The member as the server names them in a message. */
export interface NamedMember {
  readonly isMe: boolean;
  readonly name: string;
}

/** The member who gave an opinion. */
export function giverOf(opinion: WishOpinion): NamedMember {
  return { isMe: opinion.givenByMe, name: opinion.memberName };
}

/**
 * Gives the name of a member: « Vous » for the user.
 * @param unknownMessageId What is said of a member without a name, whose account the server does not know: by default, a
 * member of the group. What a member wrote stays once they left the group, unlike their opinion.
 */
export function useMemberName(unknownMessageId = 'wishes-opinion-unknown-member'): (member: NamedMember) => string {
  const { l10n } = useLocalization();
  return ({ isMe, name }) => {
    if (isMe) {
      return l10n.getString('wishes-opinion-me');
    }
    return name === '' ? l10n.getString(unknownMessageId) : name;
  };
}

/** Gives the names of several members in one text, such as « Vous, Member B et Member C ». */
export function useMemberNames(): (members: readonly NamedMember[]) => string {
  const { locale } = useAppContext();
  const memberName = useMemberName();
  return (members) => new Intl.ListFormat(locale).format(members.map(memberName));
}
