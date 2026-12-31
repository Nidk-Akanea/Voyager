import { webDarkTheme, webLightTheme } from '@fluentui/react-components';
import { describe, expect, it } from 'vitest';

import { createAmbienceTheme } from './ambienceTheme';

const GREEN = { hue: 2.4, chroma: 0.12 };

describe('createAmbienceTheme', () => {
  it('keeps the colors of Voyager without a tint', () => {
    expect(createAmbienceTheme(undefined, false)).toBe(webLightTheme);
    expect(createAmbienceTheme(undefined, true)).toBe(webDarkTheme);
  });

  it.each([
    ['light', false, webLightTheme],
    ['dark', true, webDarkTheme],
  ] as const)(
    'changes the buttons and the backgrounds, not the colors that mean something, in %s',
    (_, isDark, usual) => {
      const theme = createAmbienceTheme(GREEN, isDark);

      expect(theme.colorBrandBackground).not.toBe(usual.colorBrandBackground);
      expect(theme.colorNeutralBackground3).not.toBe(usual.colorNeutralBackground3);
      const meaningful = Object.entries(usual).filter(([token]) => /^color(Status|Palette)/.test(token));
      expect(meaningful.length).toBeGreaterThan(0);
      expect(theme).toMatchObject(Object.fromEntries(meaningful));
    },
  );
});
