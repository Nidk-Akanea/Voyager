import { describe, expect, it } from 'vitest';

import { TEXT_CONTRAST } from '../../app/ambience/backdropPalette';
import { contrast, levelsLuminance } from '../../app/ambience/colors';
import { SHADE_COLOR, SHADE_OPACITY } from './posterShade';

const WHITE_LUMINANCE = 1;

describe('the shade of a poster', () => {
  it('keeps its white texts readable even on an image all white, where it is the lightest', () => {
    const [red, green, blue] = SHADE_COLOR.map((level) =>
      Math.round(255 * (1 - SHADE_OPACITY.top) + level * SHADE_OPACITY.top),
    );

    const seen = levelsLuminance(red ?? 255, green ?? 255, blue ?? 255);

    expect(contrast(seen, WHITE_LUMINANCE)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(SHADE_OPACITY.bottom).toBeGreaterThanOrEqual(SHADE_OPACITY.top);
  });
});
