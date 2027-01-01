// The ambience of the home, and of every page that has none of its own: the sea (spec docs/specs/projet-accueil.md,
// "L'apparence", rule 1).
import { Backdrop } from '@voyager/grpc-client';

import type { Ambience } from './ambienceContext';
import { collectionImage } from './backdropCollection';

/** As visible as reading allows: there is little to read on the home. */
export const HOME_PRESENCE = 100;

export const HOME_AMBIENCE: Ambience = { image: collectionImage(Backdrop.SEA), presence: HOME_PRESENCE };
