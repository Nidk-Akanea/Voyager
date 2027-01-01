// What the user changed on the page of a wish and has not saved (spec docs/specs/projet-design-et-ambiance.md, "La page
// d'une envie"). Only what they touched is here, with what they read when they started: the rest follows what the other
// members do, and is not sent. Nothing here calls the server (saveWish.ts does).
import { equals } from '@bufbuild/protobuf';

import {
  WishDurationSchema,
  WishPeriodSchema,
  type FormattedText,
  type Wish,
  type WishDurationKind,
  type WishKind,
} from '@voyager/grpc-client';

import { isSameText } from '../../components/formattedText/blocks';
import { formatPoint } from '../maps/mapPoint';
import { canHavePosition, canHaveTiming } from './wishKinds';
import { durationFieldsOf, durationOf, periodFieldsOf, periodOf, type PeriodPart } from './wishTiming';

/** A change of the user: what they read when they started, and what they want instead. */
export interface Edit<T> {
  readonly read: T;
  readonly wanted: T;
}

/** A change of a link, an image or an attached file: nothing read for one they add, nothing wanted for one they remove. */
export type ItemEdit<T> = Edit<T | undefined>;

/** The note, with its version: the server tells by it whether another member changed the note. */
export interface NoteValue {
  readonly text: FormattedText | undefined;
  readonly version: number;
}

/** The fields of the period, as typed. */
export interface PeriodFields {
  readonly part: PeriodPart;
  readonly year: string;
}

/** The fields of the duration, as typed. */
export interface DurationFields {
  /** WishDurationKind.UNSPECIFIED for no duration. */
  readonly durationKind: WishDurationKind;
  readonly days: string;
}

/** The fields of a link, as typed. */
export interface LinkValues {
  readonly address: string;
  readonly name: string;
}

/** The parts of a wish the user changes, each apart from the others. */
export interface WishParts {
  readonly text: string;
  readonly kind: WishKind;
  readonly note: NoteValue;
  /** The coordinates, as typed; empty for no position. */
  readonly position: string;
  readonly period: PeriodFields;
  readonly duration: DurationFields;
}

/** What is said of each thing a wish holds several of, by its identifier: a link, the caption of an image, a file name. */
export interface WishItems {
  readonly links: LinkValues;
  readonly images: string;
  readonly attachments: string;
}

export type PartName = keyof WishParts;
export type ItemKind = keyof WishItems;

export type PartEdits = { readonly [Name in PartName]?: Edit<WishParts[Name]> };
export type ItemEdits = { readonly [Kind in ItemKind]: ReadonlyMap<string, ItemEdit<WishItems[Kind]>> };

/** Everything the user changed and has not saved, but the files they add (useStagedFiles.ts). */
export interface WishEdits {
  readonly parts: PartEdits;
  readonly items: ItemEdits;
}

export const NO_EDITS: WishEdits = {
  parts: {},
  items: { links: new Map(), images: new Map(), attachments: new Map() },
};

/** How a part is read on a wish, and compared: what the server would keep the same is the same. */
interface Reading<T> {
  readonly of: (wish: Wish) => T;
  readonly isSame: (one: T, other: T) => boolean;
}

const isSameTyped = (one: string, other: string) => one.trim() === other.trim();
const withoutSpaces = (text: string) => text.replaceAll(/\s/g, '');

const PARTS: { readonly [Name in PartName]: Reading<WishParts[Name]> } = {
  text: { of: ({ text }) => text, isSame: isSameTyped },
  kind: { of: ({ kind }) => kind, isSame: (one, other) => one === other },
  note: {
    of: ({ formattedNote, noteVersion }) => ({ text: formattedNote, version: noteVersion }),
    isSame: (one, other) => isSameText(one.text, other.text),
  },
  position: {
    of: ({ position }) => (position === undefined ? '' : formatPoint(position)),
    isSame: (one, other) => withoutSpaces(one) === withoutSpaces(other),
  },
  period: {
    of: ({ period }) => periodFieldsOf(period),
    isSame: (one, other) => {
      const [period, otherPeriod] = [periodOf(one), periodOf(other)];
      return period === undefined || otherPeriod === undefined
        ? period === otherPeriod
        : equals(WishPeriodSchema, period, otherPeriod);
    },
  },
  duration: {
    of: ({ duration }) => durationFieldsOf(duration),
    isSame: (one, other) => {
      const [duration, otherDuration] = [durationOf(one), durationOf(other)];
      return duration === undefined || otherDuration === undefined
        ? duration === otherDuration
        : equals(WishDurationSchema, duration, otherDuration);
    },
  },
};

/** How the links, the images or the attached files of a wish are read. */
interface ItemReading<T> {
  readonly of: (wish: Wish) => ReadonlyMap<string, T>;
  readonly isSame: (one: T, other: T) => boolean;
}

const ITEMS: { readonly [Kind in ItemKind]: ItemReading<WishItems[Kind]> } = {
  links: {
    of: ({ links }) => new Map(links.map(({ linkId, address, name }) => [linkId, { address, name }])),
    isSame: (one, other) => isSameTyped(one.address, other.address) && isSameTyped(one.name, other.name),
  },
  images: {
    of: ({ images }) => new Map(images.map(({ imageId, caption }) => [imageId, caption])),
    isSame: isSameTyped,
  },
  attachments: {
    of: ({ attachments }) => new Map(attachments.map(({ attachmentId, name }) => [attachmentId, name])),
    isSame: isSameTyped,
  },
};

// One part or kind among the others, whatever it holds: what is read of it is only compared with itself.
const readingOfPart = (name: PartName) => PARTS[name] as Reading<unknown>;
const readingOfItems = (kind: ItemKind) => ITEMS[kind] as ItemReading<unknown>;
const editOfItem = (edits: WishEdits, kind: ItemKind, id: string): ItemEdit<WishItems[ItemKind]> | undefined =>
  edits.items[kind].get(id);

const PART_NAMES = Object.keys(PARTS) as PartName[];
export const ITEM_KINDS = Object.keys(ITEMS) as ItemKind[];

/** A part as it is now on the wish. */
export function currentPart<Name extends PartName>(wish: Wish, name: Name): WishParts[Name] {
  return PARTS[name].of(wish);
}

/** A part as the page shows it: as the user wants it, or else as it is now. */
export function shownPart<Name extends PartName>(wish: Wish, edits: WishEdits, name: Name): WishParts[Name] {
  const edit: Edit<WishParts[Name]> | undefined = edits.parts[name];
  return edit === undefined ? currentPart(wish, name) : edit.wanted;
}

/** An item as it is now on the wish; undefined when it is not there. */
function currentItem<Kind extends ItemKind>(wish: Wish, kind: Kind, id: string): WishItems[Kind] | undefined {
  return ITEMS[kind].of(wish).get(id);
}

/** Whether both are written the same, to the letter: a space the user just typed must stay in the field. */
function isWrittenTheSame(one: unknown, other: unknown): boolean {
  return one === other || JSON.stringify(one) === JSON.stringify(other);
}

function withPart<Name extends PartName>(
  edits: WishEdits,
  name: Name,
  edit: Edit<WishParts[Name]> | undefined,
): WishEdits {
  return { ...edits, parts: { ...edits.parts, [name]: edit } };
}

function withItem<Kind extends ItemKind>(
  edits: WishEdits,
  kind: Kind,
  id: string,
  edit: ItemEdit<WishItems[Kind]> | undefined,
): WishEdits {
  const ofKind = new Map<string, ItemEdit<WishItems[Kind]>>(edits.items[kind]);
  if (edit === undefined) {
    ofKind.delete(id);
  } else {
    ofKind.set(id, edit);
  }
  return { ...edits, items: { ...edits.items, [kind]: ofKind } };
}

/** The user changes a part. Back to what it was, there is nothing left to save. */
export function editPart<Name extends PartName>(
  wish: Wish,
  edits: WishEdits,
  name: Name,
  wanted: WishParts[Name],
): WishEdits {
  const current = currentPart(wish, name);
  const known: Edit<WishParts[Name]> | undefined = edits.parts[name];
  const read = known === undefined ? current : known.read;
  const isBack =
    name === 'note'
      ? PARTS[name].isSame(wanted, current) || PARTS[name].isSame(wanted, read)
      : isWrittenTheSame(wanted, current) || isWrittenTheSame(wanted, read);
  return withPart(edits, name, isBack ? undefined : { read, wanted });
}

/** The user adds or changes an item, or removes it with `undefined`. */
export function editItem<Kind extends ItemKind>(
  wish: Wish,
  edits: WishEdits,
  kind: Kind,
  id: string,
  wanted: WishItems[Kind] | undefined,
): WishEdits {
  const current = currentItem(wish, kind, id);
  const known = (edits.items[kind] as ReadonlyMap<string, ItemEdit<WishItems[Kind]>>).get(id);
  const read = known === undefined ? current : known.read;
  const isBack = isWrittenTheSame(wanted, current) || isWrittenTheSame(wanted, read);
  return withItem(edits, kind, id, isBack ? undefined : { read, wanted });
}

/** The user gives up what they changed of a part: it shows as it is now. */
export function forgetPart(edits: WishEdits, name: PartName): WishEdits {
  return withPart(edits, name, undefined);
}

/** The user gives up what they changed of an item. */
export function forgetItem(edits: WishEdits, kind: ItemKind, id: string): WishEdits {
  return withItem(edits, kind, id, undefined);
}

/** The user read what another member gave, and keeps what they want all the same. */
export function keepMyPart(wish: Wish, edits: WishEdits, name: PartName): WishEdits {
  const edit = edits.parts[name];
  return edit === undefined ? edits : withPart(edits, name, { ...edit, read: currentPart(wish, name) });
}

/** As `keepMyPart`, for an item. */
export function keepMyItem(wish: Wish, edits: WishEdits, kind: ItemKind, id: string): WishEdits {
  const edit = editOfItem(edits, kind, id);
  return edit === undefined ? edits : withItem(edits, kind, id, { ...edit, read: currentItem(wish, kind, id) });
}

/** Whether another member changed the same part since the user read it, to something else than what the user wants. */
export function isPartInConflict(wish: Wish, edits: WishEdits, name: PartName): boolean {
  const { isSame } = readingOfPart(name);
  const edit = edits.parts[name];
  const current = currentPart(wish, name);
  return edit !== undefined && !isSame(current, edit.read) && !isSame(current, edit.wanted);
}

/** As `isPartInConflict`, for an item the user corrects or removes. */
export function isItemInConflict(wish: Wish, edits: WishEdits, kind: ItemKind, id: string): boolean {
  const { isSame } = readingOfItems(kind);
  const edit = editOfItem(edits, kind, id);
  const current = currentItem(wish, kind, id);
  return (
    edit?.read !== undefined &&
    current !== undefined &&
    !isSame(current, edit.read) &&
    (edit.wanted === undefined || !isSame(current, edit.wanted))
  );
}

/** Whether the item goes when the page is saved. */
export function isToBeRemoved(edits: WishEdits, kind: ItemKind, id: string): boolean {
  const edit = editOfItem(edits, kind, id);
  return edit !== undefined && edit.wanted === undefined;
}

/** Whether a wish of this type has such a part: what was typed in another one waits, in case the type comes back. */
export function hasPart(kind: WishKind, name: PartName): boolean {
  switch (name) {
    case 'position':
      return canHavePosition(kind);
    case 'period':
    case 'duration':
      return canHaveTiming(kind);
    default:
      return true;
  }
}

/** Whether the user wants something else of a part than what they read, and than what it is now. */
function isPartChanged(wish: Wish, edits: WishEdits, name: PartName): boolean {
  const { isSame } = readingOfPart(name);
  const edit = edits.parts[name];
  return edit !== undefined && !isSame(edit.wanted, edit.read) && !isSame(edit.wanted, currentPart(wish, name));
}

/** The parts to save: changed, and that the type shown has. */
export function partsToSave(wish: Wish, edits: WishEdits): readonly PartName[] {
  const kind = shownPart(wish, edits, 'kind');
  return PART_NAMES.filter((name) => hasPart(kind, name) && isPartChanged(wish, edits, name));
}

/**
 * What the user typed in parts the wish no longer has, since another member changed its type: nothing can be saved of it,
 * and it is there to copy. When the user changes the type themselves, what it hides only waits.
 */
export function lostParts(wish: Wish, edits: WishEdits): readonly PartName[] {
  if (edits.parts.kind !== undefined) {
    return [];
  }
  return PART_NAMES.filter((name) => !hasPart(wish.kind, name) && isPartChanged(wish, edits, name));
}

/** What the user typed of items another member removed, by their identifier: as `lostParts`, it is there to copy. */
export function lostItems<Kind extends ItemKind>(
  wish: Wish,
  edits: WishEdits,
  kind: Kind,
): readonly (readonly [string, WishItems[Kind]])[] {
  const ofKind = edits.items[kind] as ReadonlyMap<string, ItemEdit<WishItems[Kind]>>;
  return [...ofKind].flatMap(([id, { read, wanted }]) =>
    read === undefined || wanted === undefined || currentItem(wish, kind, id) !== undefined
      ? []
      : [[id, wanted] as const],
  );
}

/** Whether leaving would lose something the user typed, though nothing of it can be saved. */
export function hasLostEdits(wish: Wish, edits: WishEdits): boolean {
  return lostParts(wish, edits).length > 0 || ITEM_KINDS.some((kind) => lostItems(wish, edits, kind).length > 0);
}

/** The wish has a part as the user wanted it. With its type goes what the new one hides, as the page warned. */
export function forgetSavedPart(edits: WishEdits, name: PartName): WishEdits {
  const kind = edits.parts.kind?.wanted;
  return name === 'kind' && kind !== undefined
    ? PART_NAMES.filter((other) => other === 'kind' || !hasPart(kind, other)).reduce(forgetPart, edits)
    : forgetPart(edits, name);
}

/** The items to save. One another member removed has nothing left to change; an added link left empty is none. */
export function itemsToSave<Kind extends ItemKind>(
  wish: Wish,
  edits: WishEdits,
  kind: Kind,
): readonly (readonly [string, ItemEdit<WishItems[Kind]>])[] {
  const { isSame } = ITEMS[kind];
  const ofKind = edits.items[kind] as ReadonlyMap<string, ItemEdit<WishItems[Kind]>>;
  return [...ofKind].filter(([id, { read, wanted }]) => {
    const current = currentItem(wish, kind, id);
    if (wanted === undefined) {
      return current !== undefined;
    }
    if (read === undefined) {
      return !isEmpty(wanted);
    }
    return current !== undefined && !isSame(wanted, read) && !isSame(wanted, current);
  });
}

function isEmpty(value: string | LinkValues): boolean {
  return Object.values(typeof value === 'string' ? { value } : value).every((text: string) => text.trim() === '');
}

/**
 * The edits once the board was read again: what the wish now holds is no longer a change, even when it was the answer of
 * the server that was lost. Gives the same object when nothing changes.
 */
export function afterReading(wish: Wish, edits: WishEdits): WishEdits {
  let next = edits;
  for (const name of PART_NAMES) {
    const edit = edits.parts[name];
    if (edit !== undefined && readingOfPart(name).isSame(edit.wanted, currentPart(wish, name))) {
      next = forgetSavedPart(next, name);
    }
  }
  for (const kind of ITEM_KINDS) {
    for (const [id, edit] of edits.items[kind]) {
      const current = currentItem(wish, kind, id);
      const isDone =
        edit.wanted === undefined
          ? current === undefined
          : current !== undefined && readingOfItems(kind).isSame(edit.wanted, current);
      if (isDone) {
        next = forgetItem(next, kind, id);
      } else if (edit.read === undefined && current !== undefined) {
        // Added after all, then typed over: what is left is a correction.
        next = withItem(next, kind, id, { ...edit, read: current });
      }
    }
  }
  return next;
}
