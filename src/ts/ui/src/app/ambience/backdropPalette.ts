// What the app draws from the image behind a trip (spec of the design, "Les couleurs calculées"): the tint of its colors,
// and how visible the image can be while a text written on it stays readable.
import { backgroundOf, createAmbienceTheme } from './ambienceTheme';
import { contrast, levelsLuminance, luminance, oklabOf, parseHex, type Rgb, type Tint } from './colors';

/** The contrast a text needs. */
export const TEXT_CONTRAST = 4.5;

/** The pixels of an image, as a canvas gives them: red, green, blue and opacity, from 0 to 255. */
export type Pixels = Uint8ClampedArray;

export interface BackdropPalette {
  /** Undefined for an image without color: the app keeps its own. */
  readonly tint: Tint | undefined;
  /** The highest opacity of the image, from 0 to 1, in each theme. */
  readonly mostVisible: { readonly light: number; readonly dark: number };
}

/** Colors so close that they are counted as one: the darkest and the lightest of them, and how many pixels have one. */
interface ColorRange {
  readonly darkest: Levels;
  readonly lightest: Levels;
  readonly count: number;
}

/** Red, green and blue, from 0 to 255. */
type Levels = readonly [red: number, green: number, blue: number];

const CHANNELS = 4;
// Each channel is cut in ranges of 4 levels: some thousands of ranges to go through, instead of millions of pixels.
const RANGE_BITS = 6;
const RANGE_SHIFT = 8 - RANGE_BITS;
const RANGE_MASK = (1 << RANGE_BITS) - 1;
const LAST_OF_RANGE = (1 << RANGE_SHIFT) - 1;
// The hues are counted in ranges of five degrees, then smoothed: neighbours of a hue belong to the same color.
const HUE_RANGES = 72;
const SMOOTHING = [1, 2, 3, 4, 3, 2, 1] as const;
/** Weaker is a grey: a photo in black and white is never perfectly so once compressed. */
const GREY_CHROMA = 0.02;
/** The color of an image, on average, under which it has none. */
const COLORLESS_IMAGE_CHROMA = 0.005;
/** How close to the main hue a color is part of it: the cosine of some 25 degrees. */
const SAME_HUE = 0.9;
// Buttons need some color to be seen as such, and a loud image must not make them glaring.
const TINT_CHROMA = { gain: 1.35, least: 0.07, most: 0.14 } as const;
const OPACITY_STEPS = 100;

function modulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

/** Every color of an image, none left out: a single dark spot can hide a letter. */
function colorRanges(pixels: Pixels): ColorRange[] {
  const counts = new Uint32Array(1 << (3 * RANGE_BITS));
  for (let index = 0; index < pixels.length; index += CHANNELS) {
    const range =
      (((pixels[index] ?? 0) >> RANGE_SHIFT) << (2 * RANGE_BITS)) |
      (((pixels[index + 1] ?? 0) >> RANGE_SHIFT) << RANGE_BITS) |
      ((pixels[index + 2] ?? 0) >> RANGE_SHIFT);
    counts[range] = (counts[range] ?? 0) + 1;
  }
  const ranges: ColorRange[] = [];
  counts.forEach((count, range) => {
    if (count > 0) {
      const red = ((range >> (2 * RANGE_BITS)) & RANGE_MASK) << RANGE_SHIFT;
      const green = ((range >> RANGE_BITS) & RANGE_MASK) << RANGE_SHIFT;
      const blue = (range & RANGE_MASK) << RANGE_SHIFT;
      ranges.push({
        darkest: [red, green, blue],
        lightest: [red + LAST_OF_RANGE, green + LAST_OF_RANGE, blue + LAST_OF_RANGE],
        count,
      });
    }
  });
  return ranges;
}

/** The main tint of an image: the hue most of its color has, and the strength of that color. */
function mainTint(ranges: readonly ColorRange[]): Tint | undefined {
  const weights = new Float64Array(HUE_RANGES);
  const colored: { readonly hue: number; readonly chroma: number; readonly count: number }[] = [];
  let [total, pixelCount] = [0, 0];
  for (const { darkest, count } of ranges) {
    pixelCount += count;
    const { a, b } = oklabOf(...darkest);
    const chroma = Math.hypot(a, b);
    if (chroma > GREY_CHROMA) {
      const hue = Math.atan2(b, a);
      const range = Math.min(HUE_RANGES - 1, Math.floor(((hue + Math.PI) / (2 * Math.PI)) * HUE_RANGES));
      weights[range] = (weights[range] ?? 0) + chroma * count;
      total += chroma * count;
      colored.push({ hue, chroma, count });
    }
  }
  if (total <= COLORLESS_IMAGE_CHROMA * pixelCount) {
    return undefined;
  }

  const half = Math.floor(SMOOTHING.length / 2);
  const smoothed = Array.from({ length: HUE_RANGES }, (_, range) =>
    SMOOTHING.reduce((sum, factor, step) => sum + factor * (weights[modulo(range + step - half, HUE_RANGES)] ?? 0), 0),
  );
  const mainRange = smoothed.indexOf(Math.max(...smoothed));
  const hue = ((mainRange + 0.5) / HUE_RANGES) * 2 * Math.PI - Math.PI;

  // The average strength of that hue, where the strong colors count more: they are what the eye keeps.
  let [sum, weight] = [0, 0];
  for (const color of colored) {
    if (Math.cos(color.hue - hue) > SAME_HUE) {
      sum += color.chroma * color.chroma * color.count;
      weight += color.chroma * color.count;
    }
  }
  const strength = weight === 0 ? 0 : sum / weight;
  return { hue, chroma: Math.min(TINT_CHROMA.most, Math.max(TINT_CHROMA.least, strength * TINT_CHROMA.gain)) };
}

/** The lowest contrast of a text over colors, themselves seen through `opacity` over a background. */
export function lowestContrast(colors: Iterable<Levels>, background: Rgb, text: Rgb, opacity: number): number {
  // What the browser draws for each level of a channel.
  const [red, green, blue] = background.map((channel) =>
    Uint8Array.from({ length: 256 }, (_, level) => Math.round(channel * 255 * (1 - opacity) + level * opacity)),
  );
  const textLuminance = luminance(text);
  let lowest = Infinity;
  for (const color of colors) {
    const seen = levelsLuminance(red?.[color[0]] ?? 0, green?.[color[1]] ?? 0, blue?.[color[2]] ?? 0);
    lowest = Math.min(lowest, contrast(seen, textLuminance));
  }
  return lowest;
}

function colorOf(hex: string): Rgb {
  const color = parseHex(hex);
  if (color === undefined) {
    throw new Error(`The theme has no plain color where one is needed: ${hex}.`);
  }
  return color;
}

/** The highest opacity up to which a text stays readable all over the image, and at every lower one too. */
function mostVisible(ranges: readonly ColorRange[], tint: Tint | undefined, isDark: boolean): number {
  const theme = createAmbienceTheme(tint, isDark);
  const background = colorOf(backgroundOf(theme, isDark));
  const text = colorOf(theme.colorNeutralForeground1);
  // Of each range, the color closest to that of the text.
  const colors = ranges.map(({ darkest, lightest }) => (isDark ? lightest : darkest));
  let step = 0;
  while (
    step < OPACITY_STEPS &&
    lowestContrast(colors, background, text, (step + 1) / OPACITY_STEPS) >= TEXT_CONTRAST
  ) {
    step++;
  }
  return step / OPACITY_STEPS;
}

/** The same for every member who sees the same image. */
export function computePalette(pixels: Pixels): BackdropPalette {
  const ranges = colorRanges(pixels);
  const tint = mainTint(ranges);
  return {
    tint,
    mostVisible: { light: mostVisible(ranges, tint, false), dark: mostVisible(ranges, tint, true) },
  };
}
