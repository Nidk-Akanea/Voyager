// The layout and the looks shared by the screens of the trips.
import { makeStyles, tokens } from '@fluentui/react-components';

/** A window too narrow for the three columns of the board side by side. */
export const NARROW_BOARD = '@media (max-width: 960px)';

/** The high contrast of Windows, which asks for plain backgrounds and gives its own colors. */
export const HIGH_CONTRAST = '@media (forced-colors: active)';

/** The height of what is side by side above the board: the field of the new wish and the filter. */
export const BOARD_TOOL_HEIGHT = '56px';

export const useTripsStyles = makeStyles({
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    padding: tokens.spacingHorizontalXXL,
    maxWidth: '720px',
  },
  // For a page that takes all the width, such as a trip with its board.
  widePage: {
    maxWidth: 'none',
  },
  // For what is read or filled in over the image of the trip: a background of its own.
  card: {
    padding: tokens.spacingHorizontalL,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusXLarge,
  },
  // A large field with round ends, over the image.
  roundField: {
    borderRadius: tokens.borderRadiusCircular,
    boxShadow: tokens.shadow8,
    // The line Fluent UI draws under a field does not follow so round an end.
    '::after': { display: 'none' },
    // The field itself, not a button it holds.
    ':has(input:focus, select:focus)': { outline: `${tokens.strokeWidthThick} solid ${tokens.colorStrokeFocus2}` },
  },
  // For a native button that looks like what it holds, where those of Fluent UI have a look of their own.
  bareButton: {
    display: 'flex',
    alignItems: 'center',
    padding: 0,
    border: 'none',
    borderRadius: tokens.borderRadiusSmall,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: tokens.fontFamilyBase,
    fontWeight: tokens.fontWeightSemibold,
    textAlign: 'start',
    cursor: 'pointer',
    ':focus-visible': { outline: `${tokens.strokeWidthThick} solid currentcolor`, outlineOffset: '2px' },
  },
  list: {
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
  // For a list whose items stand apart, each in its frame.
  spacedList: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
  },
  framedItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    padding: tokens.spacingHorizontalM,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    // A long address breaks instead of widening the dialog.
    overflowWrap: 'anywhere',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
  },
  row: {
    display: 'flex',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalS,
  },
});
