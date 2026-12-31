// The Fluent UI themes in the tint of an image (spec of the design, "Les couleurs calculées"). Each color of Fluent UI is
// replaced by one of the tint with the same luminance: every text stays exactly as readable as in the theme Fluent UI
// checked, whatever the image. The colors that have a meaning, such as those of an error, are left alone.
import { webDarkTheme, webLightTheme, type Theme } from '@fluentui/react-components';

import { luminance, parseHex, tintOfLuminance, toHex, type Rgb, type Tint } from './colors';

// The colors of the surfaces, the texts, the outlines and the buttons. Not colorPalette… nor colorStatus…, whose colors
// have a meaning.
const TINTED_TOKENS = /^color(?:Neutral|Subtle|Brand|Compound|Transparent)/;
/** The strength of the tint of a grey: enough to go with the image, too little to look like a color. */
const GREY_CHROMA = { light: 0.012, dark: 0.03 } as const;

function isGrey([red, green, blue]: Rgb): boolean {
  return red === green && green === blue;
}

function tintedTheme(theme: Theme, tint: Tint, greyChroma: number): Theme {
  const tinted = Object.entries(theme).flatMap(([token, value]: [string, unknown]) => {
    const color = TINTED_TOKENS.test(token) && typeof value === 'string' ? parseHex(value) : undefined;
    if (color === undefined) {
      return [];
    }
    const chroma = isGrey(color) ? greyChroma : tint.chroma;
    return [[token, toHex(tintOfLuminance({ hue: tint.hue, chroma }, luminance(color)))]];
  });
  return { ...theme, ...(Object.fromEntries(tinted) as Partial<Theme>) };
}

/** The theme of the app: that of Fluent UI, in the tint of an image when there is one. */
export function createAmbienceTheme(tint: Tint | undefined, isDark: boolean): Theme {
  const theme = isDark ? webDarkTheme : webLightTheme;
  return tint === undefined ? theme : tintedTheme(theme, tint, isDark ? GREY_CHROMA.dark : GREY_CHROMA.light);
}

/** What is behind an image, in each theme: seen through it, and alone without it. */
export function backgroundOf(theme: Theme, isDark: boolean): string {
  return isDark ? theme.colorNeutralBackground3 : theme.colorNeutralBackground4;
}
