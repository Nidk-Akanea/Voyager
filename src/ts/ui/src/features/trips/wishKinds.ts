// The types of a wish, in the order the screens offer them.
import { WishKind } from '@voyager/grpc-client';

const KIND_MESSAGES: ReadonlyMap<WishKind, string> = new Map([
  [WishKind.UNSPECIFIED, 'wishes-kind-unclassified'],
  [WishKind.THEME, 'wishes-kind-theme'],
  [WishKind.DESTINATION, 'wishes-kind-destination'],
  [WishKind.ACTIVITY, 'wishes-kind-activity'],
]);

export const WISH_KINDS: readonly WishKind[] = [...KIND_MESSAGES.keys()];

/** The name of a type; one this version of the app does not know shows as a wish to classify. */
export function kindMessageId(kind: WishKind): string {
  return KIND_MESSAGES.get(kind) ?? 'wishes-kind-unclassified';
}

/**
 * Whether a wish of this type can be attached to a destination (spec, "Trier et regrouper", rule 2), to offer it or to
 * warn: the server decides. Must match Wish.CanBeAttached in src/dotnet/Voyager.Core/Trips/Wish.cs.
 */
export function isAttachable(kind: WishKind): boolean {
  return kind === WishKind.THEME || kind === WishKind.ACTIVITY;
}
