import { afterEach, describe, expect, it, vi } from 'vitest';

import { ImageRefusedError, prepareImage } from './prepareImage';

const JPEG = [0xff, 0xd8, 0xff, 0xe0];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const WEBP = [...latin('RIFF'), 1, 2, 3, 4, ...latin('WEBP')];

function latin(text: string): number[] {
  return Array.from(text, (character) => character.charCodeAt(0));
}

function fileOf(bytes: readonly number[]): Blob {
  return new Blob([new Uint8Array(bytes)]);
}

/**
 * What the browser does, replaced: it draws nothing, and gives a file of the weight the test says.
 * @param weigh Gives the weight of a drawing.
 */
function stubDrawing(width: number, height: number, weigh: (side: number, quality: number) => number = () => 10) {
  const drawings: { width: number; height: number; quality: number }[] = [];
  const close = vi.fn();
  const createImageBitmap = vi.fn(() => Promise.resolve({ width, height, close }));
  class FakeCanvas {
    constructor(
      readonly width: number,
      readonly height: number,
    ) {}
    getContext() {
      return { drawImage: () => undefined };
    }
    convertToBlob({ type, quality }: { type: string; quality: number }) {
      drawings.push({ width: this.width, height: this.height, quality });
      const weight = weigh(Math.max(this.width, this.height), quality);
      return Promise.resolve(new Blob([new Uint8Array(weight)], { type }));
    }
  }
  vi.stubGlobal('createImageBitmap', createImageBitmap);
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
  return { drawings, close, createImageBitmap };
}

async function refusalOf(file: Blob) {
  const error: unknown = await prepareImage(file).catch((reason: unknown) => reason);
  return error instanceof ImageRefusedError ? error.refusal : error;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('prepareImage', () => {
  it.each([
    ['a photo', 4000, 3000, [2048, 1536], [320, 240]],
    ['a photo taken upright', 3000, 4000, [1536, 2048], [240, 320]],
    ['a small image, never enlarged', 200, 100, [200, 100], [200, 100]],
    ['an image as thin as a thread', 9000, 1, [2048, 1], [320, 1]],
  ])('reduces %s', async (_, width, height, image, thumbnail) => {
    const { drawings, close, createImageBitmap } = stubDrawing(width, height);

    await prepareImage(fileOf(JPEG));

    expect(drawings.map((drawing) => [drawing.width, drawing.height])).toEqual([image, thumbnail]);
    // The right way up, whatever the photo says of it.
    expect(createImageBitmap).toHaveBeenCalledWith(expect.any(Blob), { imageOrientation: 'from-image' });
    expect(close).toHaveBeenCalledOnce();
  });

  it.each([
    ['PNG', PNG],
    ['WebP', WEBP],
  ])('accepts a %s file, whatever its name', async (_, bytes) => {
    stubDrawing(10, 10);

    const { image, thumbnail } = await prepareImage(fileOf(bytes));

    expect([image.length, thumbnail.length]).toEqual([10, 10]);
  });

  it('lowers the quality, then the size, of an image that weighs too much', async () => {
    const { drawings } = stubDrawing(4000, 4000, (side) => (side > 1024 ? 2 * 1024 * 1024 + 1 : 100));

    await prepareImage(fileOf(JPEG));

    expect(drawings.map(({ width, quality }) => [width, quality])).toEqual([
      [2048, 0.85],
      [2048, 0.7],
      [2048, 0.5],
      [1024, 0.5],
      [320, 0.85],
    ]);
  });

  it.each([
    ['a text named beach.jpg', latin('not an image'), 'not-accepted'],
    ['an empty file', [], 'not-accepted'],
    ['a GIF', latin('GIF89a'), 'not-accepted'],
    ['a photo of an iPhone', [0, 0, 0, 24, ...latin('ftypheic')], 'heic'],
    ['another one', [0, 0, 0, 24, ...latin('ftypmif1')], 'heic'],
  ])('refuses %s without drawing it', async (_, bytes, refusal) => {
    const { createImageBitmap } = stubDrawing(10, 10);

    expect(await refusalOf(fileOf(bytes))).toBe(refusal);
    expect(createImageBitmap).not.toHaveBeenCalled();
  });

  it('refuses a file over 50 MB without reading it', async () => {
    const file = fileOf(JPEG);
    Object.defineProperty(file, 'size', { value: 50 * 1024 * 1024 + 1 });

    expect(await refusalOf(file)).toBe('too-heavy');
  });

  it('refuses a small file that describes an image beyond measure, without drawing it', async () => {
    const { createImageBitmap } = stubDrawing(10, 10);

    // 20,000 by 20,000 pixels.
    expect(
      await refusalOf(
        fileOf([...PNG, 0, 0, 0, 13, ...latin('IHDR'), 0, 0, 0x4e, 0x20, 0, 0, 0x4e, 0x20, 8, 6, 0, 0, 0, 0]),
      ),
    ).toBe('unreadable');
    expect(createImageBitmap).not.toHaveBeenCalled();
  });

  it('refuses an image the browser cannot draw', async () => {
    stubDrawing(10, 10);
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new DOMException('damaged', 'InvalidStateError')));

    expect(await refusalOf(fileOf(PNG))).toBe('unreadable');
  });
});
