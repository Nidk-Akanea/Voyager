// The main window has no frame of its own: its page fills it, and Windows draws its buttons over the page (spec of the
// design, "La fenêtre", rules 1 and 2). They are the real ones: Windows 11 offers its layouts on "Maximize", and they
// answer even when the page does not.

/** The height of the buttons; the page learns it from the CSS variable `titlebar-area-height`. */
const TITLE_BAR_HEIGHT = 40;
// The page shows through, behind the buttons.
const NO_COLOR = '#00000000';
// Must match colorNeutralForeground1 of the Fluent UI light and dark themes, which the page is drawn in. In a trip, the page
// tints that color without changing its luminance: these stand out on the image as well as its texts.
const LIGHT_THEME_TEXT = '#242424';
const DARK_THEME_TEXT = '#ffffff';

/** The colours Windows asks its apps to use. */
export interface SystemColors {
  /** Whether the system asks for a dark theme. */
  readonly dark: boolean;
  /** The colour of the text in a contrast theme of Windows; undefined when none is chosen. */
  readonly contrastText: string | undefined;
}

export interface TitleBarOverlay {
  readonly color: string;
  readonly symbolColor: string;
  readonly height: number;
}

/** The buttons of the window, in a colour that stands out on the page. */
export function titleBarOverlay({ dark, contrastText }: SystemColors): TitleBarOverlay {
  return {
    color: NO_COLOR,
    symbolColor: contrastText ?? (dark ? DARK_THEME_TEXT : LIGHT_THEME_TEXT),
    height: TITLE_BAR_HEIGHT,
  };
}
