// The types of a wish, in the order the screens offer them.
import { WishKind } from '@voyager/grpc-client';

const KIND_MESSAGES: ReadonlyMap<WishKind, string> = new Map([
  [WishKind.UNSPECIFIED, 'wishes-kind-unclassified'],
  // A place: the contract names it after what it is for the wishes attached to it.
  [WishKind.DESTINATION, 'wishes-kind-place'],
  [WishKind.ACTIVITY, 'wishes-kind-activity'],
  [WishKind.TIME, 'wishes-kind-time'],
  [WishKind.LODGING, 'wishes-kind-lodging'],
  [WishKind.TRANSPORT, 'wishes-kind-transport'],
  [WishKind.THEME, 'wishes-kind-theme'],
]);

export const WISH_KINDS: readonly WishKind[] = [...KIND_MESSAGES.keys()];

/** The name of a type; one this version of the app does not know shows as a wish to classify. */
export function kindMessageId(kind: WishKind): string {
  return KIND_MESSAGES.get(kind) ?? 'wishes-kind-unclassified';
}

/**
 * Whether a wish of this type can be attached to a place (spec docs/specs/projet-parcours-de-l-ebauche.md, "Les types
 * d'envie", rule 7), to offer it or to warn: the server decides. Must match Wish.CanBeAttached in
 * src/dotnet/Voyager.Core/Trips/Wish.cs.
 */
export function isAttachable(kind: WishKind): boolean {
  return kind !== WishKind.UNSPECIFIED && kind !== WishKind.DESTINATION;
}

/**
 * Whether a wish of this type can have a position (spec docs/specs/projet-details-d-une-envie.md, "La position", rule 1),
 * to offer it or to warn: the server decides. Must match Wish.CanHavePosition in src/dotnet/Voyager.Core/Trips/Wish.cs.
 */
export function canHavePosition(kind: WishKind): boolean {
  return kind === WishKind.DESTINATION || kind === WishKind.ACTIVITY || kind === WishKind.LODGING;
}

/**
 * Whether a wish of this type can have a period and a duration (same spec, "La période et la durée", rule 1), to offer them
 * or to warn: the server decides. Must match Wish.CanHaveTiming in src/dotnet/Voyager.Core/Trips/Wish.cs.
 */
export function canHaveTiming(kind: WishKind): boolean {
  return kind === WishKind.TIME;
}
