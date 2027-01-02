// The one thing a card says of a wish under its name: when, for a time, or the place it is attached to (spec
// docs/specs/projet-page-du-voyage.md, "Les cartes", rule 4).
import type { Wish } from '@voyager/grpc-client';

import { useWishTimingTexts } from './useWishTimingTexts';

/** Empty when there is nothing to say. Only a time has a period and a duration. */
export function useWishDetail(wish: Wish, destinations: readonly Wish[]): string {
  const { period, duration } = useWishTimingTexts(wish);
  const timing = [period, duration].filter((text) => text !== '').join(', ');
  return timing === ''
    ? (destinations.find((candidate) => candidate.wishId === wish.destinationId)?.text ?? '')
    : timing;
}
