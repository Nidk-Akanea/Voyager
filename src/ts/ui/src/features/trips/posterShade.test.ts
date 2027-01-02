import { describe, expect, it } from 'vitest';

import { createAmbienceTheme } from '../../app/ambience/ambienceTheme';
import { TEXT_CONTRAST } from '../../app/ambience/backdropPalette';
import { contrast, levelsLuminance, parseHex } from '../../app/ambience/colors';
import { LOGO_OPACITY, LOGO_SHADE_OPACITY, SHADE_COLOR, SHADE_OPACITY, TINT_OPACITY } from './posterShade';
import { CHOSEN_KINDS, WISH_KIND_LOOKS } from './wishKindLooks';

const WHITE_LUMINANCE = 1;
/** The contrast an icon needs. */
const ICON_CONTRAST = 3;

/** What is seen of an image all white under a color, from 0 to 255: it is then the lightest. */
function whiteUnder(color: readonly number[], opacity: number): number[] {
  return color.map((level) => 255 * (1 - opacity) + level * opacity);
}

function logoContrastOn(behind: readonly number[]): number {
  return contrast(luminanceOf(behind), luminanceOf(whiteUnder(behind, 1 - LOGO_OPACITY)));
}

function luminanceOf([red = 255, green = 255, blue = 255]: readonly number[]): number {
  return levelsLuminance(Math.round(red), Math.round(green), Math.round(blue));
}

describe('the shade of a poster', () => {
  it('keeps its white texts readable even on an image all white', () => {
    expect(contrast(luminanceOf(whiteUnder(SHADE_COLOR, SHADE_OPACITY.top)), WHITE_LUMINANCE)).toBeGreaterThanOrEqual(
      TEXT_CONTRAST,
    );
    expect(SHADE_OPACITY.bottom).toBeGreaterThanOrEqual(SHADE_OPACITY.top);
  });

  it('keeps the transparent logo of a type visible even on an image all white', () => {
    expect(logoContrastOn(whiteUnder(SHADE_COLOR, LOGO_SHADE_OPACITY))).toBeGreaterThanOrEqual(ICON_CONTRAST);
  });

  it('does without a shade behind the logo on the color of a type, or of the ambience for a wish to classify', () => {
    const ofAmbiences = [
      undefined,
      { hue: 0, chroma: 0.1 },
      { hue: 120, chroma: 0.1 },
      { hue: 240, chroma: 0.1 },
    ].flatMap((tint) => [false, true].map((isDark) => createAmbienceTheme(tint, isDark).colorBrandBackground));
    for (const hex of [...CHOSEN_KINDS.map((kind) => WISH_KIND_LOOKS[kind].color), ...ofAmbiences]) {
      const color = (parseHex(hex) ?? [1, 1, 1]).map((level) => level * 255);
      expect(logoContrastOn(whiteUnder(color, TINT_OPACITY))).toBeGreaterThanOrEqual(ICON_CONTRAST);
    }
  });
});
