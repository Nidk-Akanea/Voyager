// Where the group stands about a wish and what its members think of it, as the screens say it: the server decides the
// order, the score and what is allowed (spec docs/specs/projet-tableau-et-avis-des-envies.md).
import type { FluentIcon } from '@fluentui/react-icons';

import { WishOpinionLevel, WishStatus, type Wish, type WishOpinion } from '@voyager/grpc-client';

import {
  FineByMeIcon,
  LoveItIcon,
  MustHaveIcon,
  NewWishIcon,
  NotForMeIcon,
  RejectedIcon,
  SelectedIcon,
  ToWorkOnIcon,
  YesButIcon,
} from '../../components/icons';

const STATUS_MESSAGES: ReadonlyMap<WishStatus, string> = new Map([
  [WishStatus.NEW, 'wishes-status-new'],
  [WishStatus.TO_WORK_ON, 'wishes-status-to-work-on'],
  [WishStatus.SELECTED, 'wishes-status-selected'],
  [WishStatus.REJECTED, 'wishes-status-rejected'],
]);

/** The name of a status; one this version of the app does not know has a name that says nothing more. */
export function statusMessageId(status: WishStatus): string {
  return STATUS_MESSAGES.get(status) ?? 'wishes-status-other';
}

/** How a column of the board shows: its icon and its name, that of several wishes. */
export const COLUMN_LOOKS: ReadonlyMap<WishStatus, { readonly Icon: FluentIcon; readonly nameId: string }> = new Map([
  [WishStatus.NEW, { Icon: NewWishIcon, nameId: 'wishes-column-new' }],
  [WishStatus.TO_WORK_ON, { Icon: ToWorkOnIcon, nameId: 'wishes-column-to-work-on' }],
  [WishStatus.SELECTED, { Icon: SelectedIcon, nameId: 'wishes-column-selected' }],
  [WishStatus.REJECTED, { Icon: RejectedIcon, nameId: 'wishes-column-rejected' }],
]);

/** What the screens say of an opinion: its name, and the question they ask when a member chooses it. */
const LEVEL_MESSAGES: ReadonlyMap<WishOpinionLevel, { readonly name: string; readonly question: string }> = new Map([
  [WishOpinionLevel.MUST_HAVE, { name: 'wishes-opinion-must-have', question: 'wishes-opinion-must-have-question' }],
  [WishOpinionLevel.LOVE_IT, { name: 'wishes-opinion-love-it', question: 'wishes-opinion-love-it-question' }],
  [WishOpinionLevel.FINE_BY_ME, { name: 'wishes-opinion-fine-by-me', question: 'wishes-opinion-fine-by-me-question' }],
  [WishOpinionLevel.YES_BUT, { name: 'wishes-opinion-yes-but', question: 'wishes-opinion-yes-but-question' }],
  [WishOpinionLevel.NOT_FOR_ME, { name: 'wishes-opinion-not-for-me', question: 'wishes-opinion-not-for-me-question' }],
]);

/** The opinions a member may give, the most favorable first. */
export const OPINION_LEVELS: readonly WishOpinionLevel[] = [...LEVEL_MESSAGES.keys()];

/** The icons of the opinions a member gives in one click, the most favorable first. */
export const OPINION_ICONS: ReadonlyMap<WishOpinionLevel, FluentIcon> = new Map([
  [WishOpinionLevel.MUST_HAVE, MustHaveIcon],
  [WishOpinionLevel.LOVE_IT, LoveItIcon],
  [WishOpinionLevel.FINE_BY_ME, FineByMeIcon],
  [WishOpinionLevel.YES_BUT, YesButIcon],
  [WishOpinionLevel.NOT_FOR_ME, NotForMeIcon],
]);

/** The name of an opinion; one this version of the app does not know has a name that says nothing more. */
export function levelMessageId(level: WishOpinionLevel): string {
  return LEVEL_MESSAGES.get(level)?.name ?? 'wishes-opinion-other';
}

/** The question asked to a member who chooses this opinion (spec, "L'avis", rule 2). */
export function questionMessageId(level: WishOpinionLevel): string {
  return LEVEL_MESSAGES.get(level)?.question ?? 'wishes-opinion-fine-by-me-question';
}

/** The opinion of the user on a wish, if they gave one. */
export function myOpinion(wish: Wish): WishOpinion | undefined {
  return wish.opinions.find((opinion) => opinion.givenByMe);
}

/** Whether the group works on the wish: only then do its questions change (spec of the draft, "Les questions", rule 8). */
export function canHaveQuestions(wish: Wish): boolean {
  return wish.status === WishStatus.TO_WORK_ON;
}

/** The opinions of the members who cannot do without the wish: its rejection asks for a confirmation that names them. */
export function mustHaveOpinions(wish: Wish): readonly WishOpinion[] {
  return wish.opinions.filter((opinion) => opinion.level === WishOpinionLevel.MUST_HAVE);
}

/**
 * Whether the user must confirm the move, as far as the board says: a dialog then says what speaks against it. The
 * server decides all the same, on what it knows by then.
 */
export function mustConfirm(wish: Wish, status: WishStatus): boolean {
  switch (status) {
    case WishStatus.SELECTED:
      return !wish.isReadyToSelect;
    case WishStatus.REJECTED:
      return mustHaveOpinions(wish).length > 0 || wish.agreement?.isReached === true;
    default:
      return false;
  }
}

/** The wishes that count in the three must-haves of the user (spec, "L'avis", rule 3), to name them after a refusal. */
export function myMustHaves(wishes: readonly Wish[]): readonly Wish[] {
  return wishes.filter(
    (wish) => wish.status !== WishStatus.REJECTED && myOpinion(wish)?.level === WishOpinionLevel.MUST_HAVE,
  );
}
