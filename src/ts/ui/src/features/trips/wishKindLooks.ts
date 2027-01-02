// What makes a type of wish recognizable at a glance: its icon and its colors, which do not follow the ambience of the
// trip (spec docs/specs/projet-page-du-voyage.md, "L'apparence", rule 4). Never the color alone: always with the icon.
import { tokens } from '@fluentui/react-components';
import type { FluentIcon } from '@fluentui/react-icons';

import { WishKind } from '@voyager/grpc-client';

import { ActivityIcon, LodgingIcon, PlaceIcon, ThemeIcon, TimeIcon, TransportIcon } from '../../components/icons';
import { WISH_KINDS } from './wishKinds';

/** A type a member gives a wish. */
export type ChosenKind = Exclude<WishKind, WishKind.UNSPECIFIED>;

export interface WishKindLook {
  readonly Icon: FluentIcon;
  /** Under something white, in a light theme. */
  readonly color: string;
  /** Under something black, in a dark theme. */
  readonly darkThemeColor: string;
  /** Names one wish of the type, to choose it. */
  readonly oneOfItMessageId: string;
  /** Asks for a wish of the type. */
  readonly questionMessageId: string;
}

export const WISH_KIND_LOOKS: Readonly<Record<ChosenKind, WishKindLook>> = {
  [WishKind.DESTINATION]: {
    Icon: PlaceIcon,
    color: '#0b5a63',
    darkThemeColor: '#7fd1d9',
    oneOfItMessageId: 'wishes-new-place',
    questionMessageId: 'wishes-new-place-question',
  },
  [WishKind.ACTIVITY]: {
    Icon: ActivityIcon,
    color: '#0a4f8c',
    darkThemeColor: '#8fc3f5',
    oneOfItMessageId: 'wishes-new-activity',
    questionMessageId: 'wishes-new-activity-question',
  },
  [WishKind.TIME]: {
    Icon: TimeIcon,
    color: '#8f4512',
    darkThemeColor: '#f2b07f',
    oneOfItMessageId: 'wishes-new-time',
    questionMessageId: 'wishes-new-time-question',
  },
  [WishKind.LODGING]: {
    Icon: LodgingIcon,
    color: '#7a3b69',
    darkThemeColor: '#e3a8d2',
    oneOfItMessageId: 'wishes-new-lodging',
    questionMessageId: 'wishes-new-lodging-question',
  },
  [WishKind.TRANSPORT]: {
    Icon: TransportIcon,
    color: '#3f4f8f',
    darkThemeColor: '#b0bcf0',
    oneOfItMessageId: 'wishes-new-transport',
    questionMessageId: 'wishes-new-transport-question',
  },
  [WishKind.THEME]: {
    Icon: ThemeIcon,
    color: '#566318',
    darkThemeColor: '#c3d17a',
    oneOfItMessageId: 'wishes-new-theme',
    questionMessageId: 'wishes-new-theme-question',
  },
};

/** The types a member chooses from to note a wish, in the order of the other screens. */
export const CHOSEN_KINDS: readonly ChosenKind[] = WISH_KINDS.filter((kind) => kind !== WishKind.UNSPECIFIED);

/** A wish to classify, or of a type this version of the app does not know, has no look of its own. */
export function isChosenKind(kind: WishKind): kind is ChosenKind {
  return kind in WISH_KIND_LOOKS;
}

/** The color of a poster, under something white in any theme: that of the ambience for a wish to classify. */
export function posterColor(kind: WishKind): string {
  return isChosenKind(kind) ? WISH_KIND_LOOKS[kind].color : tokens.colorBrandBackground;
}
