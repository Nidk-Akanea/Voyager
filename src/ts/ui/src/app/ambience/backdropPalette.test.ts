import { join } from 'node:path';

import type { Theme } from '@fluentui/react-components';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { backgroundOf, createAmbienceTheme } from './ambienceTheme';
import { computePalette, lowestContrast, TEXT_CONTRAST, type Pixels } from './backdropPalette';
import { BACKDROP_COLLECTION } from './backdropCollection';
import { contrast, luminance, parseHex, type Rgb } from './colors';

const FILES = ['sea', 'sea-in-the-evening', 'mountain', 'countryside', 'desert', 'city'] as const;

/** The file delivered with the app, in full size, as the app reads it. */
async function pixelsOf(file: string): Promise<Pixels> {
  const image = sharp(join(import.meta.dirname, 'images', `${file}.webp`));
  return new Uint8ClampedArray(await image.ensureAlpha().raw().toBuffer());
}

/** Every exact color of an image, once: not the ranges the app rounds them to. */
function colorsOf(pixels: Pixels): (readonly [number, number, number])[] {
  const colors = new Set<number>();
  for (let index = 0; index < pixels.length; index += 4) {
    colors.add(((pixels[index] ?? 0) << 16) | ((pixels[index + 1] ?? 0) << 8) | (pixels[index + 2] ?? 0));
  }
  return Array.from(colors, (color) => [color >> 16, (color >> 8) & 255, color & 255]);
}

/** An image of 100 × 100 pixels. */
function drawn(colorAt: (x: number, y: number) => readonly [number, number, number]): Pixels {
  const pixels = new Uint8ClampedArray(100 * 100 * 4);
  for (let y = 0; y < 100; y++) {
    for (let x = 0; x < 100; x++) {
      pixels.set([...colorAt(x, y), 255], (y * 100 + x) * 4);
    }
  }
  return pixels;
}

const RAINBOW = [
  [255, 0, 0],
  [255, 255, 0],
  [0, 255, 0],
  [0, 255, 255],
  [0, 0, 255],
  [255, 0, 255],
] as const;

const EXTREME_IMAGES: readonly (readonly [string, Pixels])[] = [
  ['all white', drawn(() => [255, 255, 255])],
  ['all black', drawn(() => [0, 0, 0])],
  ['black and white', drawn((x, y) => ((x + y) % 2 === 0 ? [0, 0, 0] : [255, 255, 255]))],
  ['very colorful', drawn((x, y) => RAINBOW[(x + 3 * y) % RAINBOW.length] ?? [0, 0, 0])],
];

function color(theme: Theme, token: keyof Theme): Rgb {
  const read = parseHex(String(theme[token]));
  if (read === undefined) {
    throw new Error(`${token} is not a plain color.`);
  }
  return read;
}

/** What is written on what, and the contrast it needs. */
const PAIRS: readonly (readonly [keyof Theme, keyof Theme, number])[] = [
  ['colorNeutralForeground1', 'colorNeutralBackground1', 4.5],
  ['colorNeutralForeground2', 'colorNeutralBackground1', 4.5],
  ['colorNeutralForeground3', 'colorNeutralBackground1', 4.5],
  ['colorNeutralForeground1', 'colorNeutralBackground3', 4.5],
  ['colorNeutralForeground3', 'colorNeutralBackground3', 4.5],
  ['colorNeutralForeground1Hover', 'colorNeutralBackground1Hover', 4.5],
  ['colorNeutralForeground1Pressed', 'colorNeutralBackground1Pressed', 4.5],
  ['colorNeutralForegroundOnBrand', 'colorBrandBackground', 4.5],
  ['colorNeutralForegroundOnBrand', 'colorBrandBackgroundHover', 4.5],
  ['colorNeutralForegroundOnBrand', 'colorBrandBackgroundPressed', 4.5],
  ['colorBrandForegroundLink', 'colorNeutralBackground1', 4.5],
  ['colorBrandForeground1', 'colorNeutralBackground1', 4.5],
  ['colorNeutralStrokeAccessible', 'colorNeutralBackground1', 3],
  ['colorCompoundBrandStroke', 'colorNeutralBackground1', 3],
  ['colorCompoundBrandBackground', 'colorNeutralBackground1', 3],
  ['colorBrandStroke1', 'colorNeutralBackground3', 3],
];

/** The texts and the outlines that are too close to what is behind them, in one theme. */
function unreadable(theme: Theme): string[] {
  return PAIRS.flatMap(([front, back, needed]) => {
    const found = contrast(luminance(color(theme, front)), luminance(color(theme, back)));
    return found >= needed ? [] : [`${front} on ${back}: ${found.toFixed(2)}`];
  });
}

/** Checks both themes of an image. */
function expectReadable(pixels: Pixels) {
  const palette = computePalette(pixels);
  const colors = colorsOf(pixels);
  for (const isDark of [false, true]) {
    const theme = createAmbienceTheme(palette.tint, isDark);
    expect(unreadable(theme)).toEqual([]);

    const background = parseHex(backgroundOf(theme, isDark)) ?? [0, 0, 0];
    const text = color(theme, 'colorNeutralForeground1');
    const most = isDark ? palette.mostVisible.dark : palette.mostVisible.light;
    for (const presence of [0, 0.6, 1]) {
      expect(lowestContrast(colors, background, text, presence * most)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    }
  }
}

describe('computePalette', () => {
  it('knows every image of the collection', () => {
    expect(BACKDROP_COLLECTION.map((image) => image.url.replace(/^.*\/|\.webp$/g, ''))).toEqual(FILES);
  });

  it.each(FILES)('keeps every text readable on "%s"', async (file) => {
    expectReadable(await pixelsOf(file));
  });

  it.each(EXTREME_IMAGES)('keeps every text readable on an image that is %s', (_, pixels) => {
    expectReadable(pixels);
  });

  it.each(FILES)('shows something of "%s" in both themes', async (file) => {
    const { mostVisible } = computePalette(await pixelsOf(file));

    expect(mostVisible.light).toBeGreaterThan(0.3);
    expect(mostVisible.dark).toBeGreaterThan(0.3);
  });

  it('gives the same colors each time', async () => {
    const pixels = await pixelsOf('mountain');

    expect(computePalette(pixels)).toEqual(computePalette(pixels));
  });
});

describe('the tint of an image', () => {
  const tintOf = (pixels: Pixels) => computePalette(pixels).tint;

  it('has nothing to say of an image without color', () => {
    expect(tintOf(drawn((x) => [x, x, x]))).toBeUndefined();
  });

  it('takes the color most of the image has, whatever else is on it', () => {
    const blue = tintOf(drawn(() => [40, 90, 200]));
    const mostlyBlue = tintOf(drawn((x) => (x < 80 ? [40, 90, 200] : [220, 60, 40])));

    expect(mostlyBlue?.hue).toBeCloseTo(blue?.hue ?? 0, 1);
  });

  it('never gives a glaring color, nor one too weak for a button', () => {
    expect(tintOf(drawn(() => [255, 0, 0]))?.chroma).toBeLessThanOrEqual(0.14);
    expect(tintOf(drawn(() => [120, 130, 140]))?.chroma ?? 0.07).toBeGreaterThanOrEqual(0.07);
  });
});
