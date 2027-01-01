// Makes, from a file the user chose, the image the group will see (spec docs/specs/projet-images-et-pieces-jointes.md, "Les
// images", rules 3 to 5; ADR-0023). Only what is drawn is kept: drawing the image again leaves out where and when a photo
// was taken, with which device, and the name of the file. The original stays on the computer, unchanged.

import { readImageDimensions } from './imageDimensions';

/** The images the user can choose. HEIC too: they then read how to get it as a JPEG. */
export const SHOWN_IMAGE_TYPES = 'image/jpeg,image/png,image/webp,.heic,.heif';

/** The largest file the user may choose. */
const MAXIMUM_FILE_BYTES = 50 * 1024 * 1024;
/**
 * The largest image that is drawn, that of the most detailed phones: it takes some two gigabytes of memory for a moment,
 * and a small file can describe a far larger one.
 */
const MAXIMUM_PIXELS = 200_000_000;

// Must match PreparedImage.cs in src/dotnet/Voyager.Core/Trips, which refuses more.
const MAXIMUM_IMAGE = { side: 2048, bytes: 2 * 1024 * 1024 } as const;
const MAXIMUM_THUMBNAIL = { side: 320, bytes: 100 * 1024 } as const;

const PREPARED_TYPE = 'image/webp';
// The first one light enough is kept. Nearly always the first: only an image full of tiny details needs more.
const ATTEMPTS = [
  { quality: 0.85, scale: 1 },
  { quality: 0.7, scale: 1 },
  { quality: 0.5, scale: 1 },
  { quality: 0.5, scale: 0.5 },
] as const;

// What the first bytes of a file say of its format, whatever its name.
const SIGNATURE_BYTES = 12;
const ACCEPTED_SIGNATURES = [/^\xFF\xD8\xFF/, /^\x89PNG/, /^RIFF[^]{4}WEBP/];
const HEIC_SIGNATURE = /^[^]{4}ftyp(?:hei|hev|mif|msf)/;

/** What is sent to the server. */
export interface PreparedImage {
  readonly image: Uint8Array;
  readonly thumbnail: Uint8Array;
}

/** Why a file cannot become an image of a wish or of a trip. Choosing it again would change nothing. */
export type ImageRefusal =
  | 'too-heavy'
  /** The format of the photos of an iPhone, which the app cannot read. */
  | 'heic'
  | 'not-accepted'
  /** It says it is an image, but it cannot be drawn: damaged, or beyond measure. */
  | 'unreadable';

export class ImageRefusedError extends Error {
  constructor(readonly refusal: ImageRefusal) {
    super(`The file cannot become an image: ${refusal}.`);
    this.name = 'ImageRefusedError';
  }
}

/**
 * Reduces an image, and makes its thumbnail.
 * @throws ImageRefusedError when the file cannot become an image.
 */
export async function prepareImage(file: Blob): Promise<PreparedImage> {
  if (file.size > MAXIMUM_FILE_BYTES) {
    throw new ImageRefusedError('too-heavy');
  }
  const start = String.fromCharCode(...new Uint8Array(await file.slice(0, SIGNATURE_BYTES).arrayBuffer()));
  if (HEIC_SIGNATURE.test(start)) {
    throw new ImageRefusedError('heic');
  }
  if (!ACCEPTED_SIGNATURES.some((signature) => signature.test(start))) {
    throw new ImageRefusedError('not-accepted');
  }

  const dimensions = await readImageDimensions(file);
  if (dimensions !== undefined && dimensions.width * dimensions.height > MAXIMUM_PIXELS) {
    throw new ImageRefusedError('unreadable');
  }

  const picture = await read(file);
  try {
    return {
      image: await draw(picture, MAXIMUM_IMAGE),
      thumbnail: await draw(picture, MAXIMUM_THUMBNAIL),
    };
  } finally {
    // Up to hundreds of megabytes, which would otherwise wait for the garbage collector.
    picture.close();
  }
}

/** The picture the right way up; the first one of an animation. */
async function read(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new ImageRefusedError('unreadable');
  }
}

/** Draws the picture again, never larger, until it is light enough. */
async function draw(picture: ImageBitmap, maximum: { side: number; bytes: number }): Promise<Uint8Array> {
  const reduction = Math.min(1, maximum.side / Math.max(picture.width, picture.height));
  for (const { quality, scale } of ATTEMPTS) {
    // At least one pixel, for a picture as thin as a thread.
    const width = Math.max(1, Math.round(picture.width * reduction * scale));
    const height = Math.max(1, Math.round(picture.height * reduction * scale));
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    if (context === null) {
      break;
    }
    context.imageSmoothingQuality = 'high';
    context.drawImage(picture, 0, 0, width, height);
    const drawn = await canvas.convertToBlob({ type: PREPARED_TYPE, quality });
    if (drawn.size <= maximum.bytes) {
      return new Uint8Array(await drawn.arrayBuffer());
    }
  }
  throw new ImageRefusedError('unreadable');
}
