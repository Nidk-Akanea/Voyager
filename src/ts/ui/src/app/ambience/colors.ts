// Colors, and how readable one is on another. The hue and the strength of a color are those of OKLab, where equal steps
// look equal; the contrast is that of WCAG, which only depends on the luminance.

/** Red, green and blue in sRGB, from 0 to 1. */
export type Rgb = readonly [red: number, green: number, blue: number];

/** The hue of a color, in radians, and its strength: 0 for a grey, some 0.3 for the brightest color of a screen. */
export interface Tint {
  readonly hue: number;
  readonly chroma: number;
}

const WHITE_LUMINANCE = 1;
// Halving the range of lightness this many times is far more precise than the 256 levels of a channel.
const LUMINANCE_STEPS = 24;
// Above the 1 of white, so that the search never stops short of a very light color.
const HIGHEST_LIGHTNESS = 1.2;
const CHROMA_STEP = 0.004;
// Rounding to 256 levels hides what goes past the screen by less.
const GAMUT_MARGIN = 1e-4;

function toLinear(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function toEncoded(value: number): number {
  return value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
}

/** The linear light of each of the 256 levels of a channel: computing it for each pixel of an image would be slow. */
const LINEAR_LEVELS = Float64Array.from({ length: 256 }, (_, level) => toLinear(level / 255));

function linearLevel(level: number): number {
  return LINEAR_LEVELS[level] ?? 0;
}

function linearLuminance(red: number, green: number, blue: number): number {
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The luminance of a color given by the 256 levels of its channels. */
export function levelsLuminance(red: number, green: number, blue: number): number {
  return linearLuminance(linearLevel(red), linearLevel(green), linearLevel(blue));
}

export function luminance([red, green, blue]: Rgb): number {
  return linearLuminance(toLinear(red), toLinear(green), toLinear(blue));
}

/** The contrast of two luminances, from 1 to 21. */
export function contrast(one: number, other: number): number {
  return (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);
}

/** The green-red (a) and blue-yellow (b) of a color, given by the 256 levels of its channels, in OKLab. */
export function oklabOf(red: number, green: number, blue: number): { readonly a: number; readonly b: number } {
  const [r, g, bl] = [linearLevel(red), linearLevel(green), linearLevel(blue)];
  const long = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl);
  const medium = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl);
  const short = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl);
  return {
    a: 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    b: 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  };
}

/** A color of OKLab in linear light; a channel is out of 0 to 1 when no screen shows the color. */
function linearOf(lightness: number, { hue, chroma }: Tint): Rgb {
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const long = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
}

/**
 * The color of this tint that is exactly as light, for the contrast, as asked: it can stand in for another one of the
 * same luminance without changing what is readable. Weaker than asked when no screen shows it that strong.
 */
export function tintOfLuminance(tint: Tint, wanted: number): Rgb {
  if (wanted >= WHITE_LUMINANCE) {
    return [1, 1, 1];
  }
  for (let chroma = tint.chroma; chroma > 0; chroma -= CHROMA_STEP) {
    let [low, high] = [0, HIGHEST_LIGHTNESS];
    for (let step = 0; step < LUMINANCE_STEPS; step++) {
      const middle = (low + high) / 2;
      if (linearLuminance(...linearOf(middle, { hue: tint.hue, chroma })) < wanted) {
        low = middle;
      } else {
        high = middle;
      }
    }
    const linear = linearOf((low + high) / 2, { hue: tint.hue, chroma });
    if (linear.every((channel) => channel >= -GAMUT_MARGIN && channel <= 1 + GAMUT_MARGIN)) {
      const [red, green, blue] = linear.map((channel) => toEncoded(Math.min(1, Math.max(0, channel))));
      return [red ?? 0, green ?? 0, blue ?? 0];
    }
  }
  const grey = toEncoded(wanted);
  return [grey, grey, grey];
}

/** Reads `#rrggbb`; undefined for anything else, such as a transparent color. */
export function parseHex(text: string): Rgb | undefined {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(text);
  if (match === null) {
    return undefined;
  }
  const [red, green, blue] = match.slice(1).map((channel) => Number.parseInt(channel, 16) / 255);
  return [red ?? 0, green ?? 0, blue ?? 0];
}

export function toHex(color: Rgb): string {
  return `#${color
    .map((channel) =>
      Math.round(channel * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}
