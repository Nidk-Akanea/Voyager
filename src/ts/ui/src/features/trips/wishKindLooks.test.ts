import { describe, expect, it } from 'vitest';

import { contrast, luminance, parseHex } from '../../app/ambience/colors';
import { CHOSEN_KINDS, WISH_KIND_LOOKS } from './wishKindLooks';

function contrastOf(...colors: readonly [string, string]): number {
  const [one, other] = colors.map((color) => luminance(parseHex(color) ?? [0.5, 0.5, 0.5]));
  return contrast(one ?? 0, other ?? 0);
}

describe('WISH_KIND_LOOKS', () => {
  it('has colors on which the icon and the name of a type are readable, in both themes', () => {
    for (const kind of CHOSEN_KINDS) {
      const { color, darkThemeColor } = WISH_KIND_LOOKS[kind];
      expect(contrastOf(color, '#ffffff')).toBeGreaterThanOrEqual(4.5);
      expect(contrastOf(darkThemeColor, '#000000')).toBeGreaterThanOrEqual(4.5);
    }
  });
});
