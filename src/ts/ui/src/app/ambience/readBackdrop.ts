// Reads the image behind a trip and what the app draws from it, once per image: the pixels are only needed for that.
import { computePalette, type BackdropPalette } from './backdropPalette';

const known = new Map<string, Promise<BackdropPalette>>();

async function read(url: string): Promise<BackdropPalette> {
  const image = new Image();
  image.src = url;
  // Once it is decoded, the page can also show it without a blank moment.
  await image.decode();
  const canvas = new OffscreenCanvas(image.naturalWidth, image.naturalHeight);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) {
    throw new Error('The browser gave no 2D canvas to read the pixels of the image on.');
  }
  // In full size: reducing it would blur the small spots a letter could disappear on.
  context.drawImage(image, 0, 0);
  return computePalette(context.getImageData(0, 0, canvas.width, canvas.height).data);
}

/** Fails when the image cannot be read; asking again then tries again. */
export function readBackdrop(url: string): Promise<BackdropPalette> {
  const already = known.get(url);
  if (already !== undefined) {
    return already;
  }
  const reading = read(url).catch((error: unknown) => {
    known.delete(url);
    throw error;
  });
  known.set(url, reading);
  return reading;
}
