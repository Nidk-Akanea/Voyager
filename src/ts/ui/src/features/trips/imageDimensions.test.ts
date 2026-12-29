import { describe, expect, it } from 'vitest';

import { readImageDimensions } from './imageDimensions';

const latin = (text: string) => Array.from(text, (character) => character.charCodeAt(0));
const zeros = (count: number) => Array.from({ length: count }, () => 0);
const webP = (...part: readonly number[]) => [...latin('RIFF'), 0, 0, 0, 0, ...latin('WEBP'), ...part, ...zeros(10)];

const JPEG_START = [0xff, 0xd8];
// What a photo says of itself, 20 bytes long: here, bytes that look like dimensions.
const JPEG_EXIF = [0xff, 0xe1, 0, 20, ...Array.from({ length: 18 }, () => 0xc0)];
// 300 by 200 pixels.
const JPEG_FRAME = [0xff, 0xc2, 0, 17, 8, 0, 200, 1, 44, 3, 1, 0x22];
const JPEG_TABLE = [0xff, 0xc4, 0, 4, 1, 2];

describe('readImageDimensions', () => {
  it.each([
    [
      'a PNG',
      [0x89, ...latin('PNG'), 13, 10, 26, 10, 0, 0, 0, 13, ...latin('IHDR'), 0, 0, 1, 44, 0, 0, 0, 200, ...zeros(6)],
    ],
    ['a JPEG', [...JPEG_START, ...JPEG_EXIF, ...JPEG_TABLE, ...JPEG_FRAME]],
    ['a JPEG whose marker starts twice', [...JPEG_START, 0xff, ...JPEG_FRAME]],
    ['a lossy WebP', webP(...latin('VP8 '), 0, 0, 0, 0, 0, 0, 0, 0x9d, 1, 0x2a, 44, 1, 200, 0)],
    // 299 and 199, on 14 bits each.
    ['a lossless WebP', webP(...latin('VP8L'), 0, 0, 0, 0, 0x2f, 0x2b, 0xc1, 0x31, 0)],
    ['an extended WebP', webP(...latin('VP8X'), 10, 0, 0, 0, 0, 0, 0, 0, 43, 1, 0, 199, 0, 0)],
  ])('reads those of %s', async (_, bytes) => {
    expect(await readImageDimensions(new Blob([new Uint8Array(bytes)]))).toEqual({ width: 300, height: 200 });
  });

  it.each([
    ['an empty file', []],
    ['a PNG cut short', [0x89, ...latin('PNG')]],
    ['a JPEG cut short', [...JPEG_START, ...JPEG_EXIF]],
    ['a JPEG with something else between its parts', [...JPEG_START, ...JPEG_EXIF, 1, ...JPEG_FRAME]],
    ['a WebP that starts with an unknown part', webP(...latin('ABCD'), ...zeros(20))],
  ])('says nothing of %s', async (_, bytes) => {
    expect(await readImageDimensions(new Blob([new Uint8Array(bytes)]))).toBeUndefined();
  });
});
