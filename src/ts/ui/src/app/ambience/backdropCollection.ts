// The images delivered with Voyager to go behind a trip, in the order they are offered (spec of the design, "L'ambiance du
// voyage", rule 2). Drawn for Voyager: nobody else has rights on them.
import { Backdrop } from '@voyager/grpc-client';

import type { BackdropImage } from './ambienceContext';
import cityThumbnail from './images/city.small.webp';
import city from './images/city.webp';
import countrysideThumbnail from './images/countryside.small.webp';
import countryside from './images/countryside.webp';
import desertThumbnail from './images/desert.small.webp';
import desert from './images/desert.webp';
import mountainThumbnail from './images/mountain.small.webp';
import mountain from './images/mountain.webp';
import seaInTheEveningThumbnail from './images/sea-in-the-evening.small.webp';
import seaInTheEvening from './images/sea-in-the-evening.webp';
import seaThumbnail from './images/sea.small.webp';
import sea from './images/sea.webp';

export interface CollectionImage extends BackdropImage {
  readonly backdrop: Backdrop;
  /** The message that names it. */
  readonly id: string;
  readonly thumbnailUrl: string;
}

export const BACKDROP_COLLECTION: readonly CollectionImage[] = [
  { backdrop: Backdrop.SEA, id: 'trips-backdrop-sea', url: sea, thumbnailUrl: seaThumbnail },
  {
    backdrop: Backdrop.SEA_IN_THE_EVENING,
    id: 'trips-backdrop-sea-in-the-evening',
    url: seaInTheEvening,
    thumbnailUrl: seaInTheEveningThumbnail,
  },
  { backdrop: Backdrop.MOUNTAIN, id: 'trips-backdrop-mountain', url: mountain, thumbnailUrl: mountainThumbnail },
  {
    backdrop: Backdrop.COUNTRYSIDE,
    id: 'trips-backdrop-countryside',
    url: countryside,
    thumbnailUrl: countrysideThumbnail,
  },
  { backdrop: Backdrop.DESERT, id: 'trips-backdrop-desert', url: desert, thumbnailUrl: desertThumbnail },
  { backdrop: Backdrop.CITY, id: 'trips-backdrop-city', url: city, thumbnailUrl: cityThumbnail },
];

/** The image of the collection; undefined for one of a newer version of Voyager, which this one does not have. */
export function collectionImage(backdrop: Backdrop): CollectionImage | undefined {
  return BACKDROP_COLLECTION.find((image) => image.backdrop === backdrop);
}
