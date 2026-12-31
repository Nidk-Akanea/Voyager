// The layout shared by the screens of the trips: a page, a list without bullets and its items, a form,
// a row of fields and buttons.
import { makeStyles, tokens } from '@fluentui/react-components';

export const useTripsStyles = makeStyles({
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    padding: tokens.spacingHorizontalXXL,
    maxWidth: '720px',
  },
  // For a page wider than its texts and its forms, such as a trip with its board: these go in `content`.
  widePage: {
    maxWidth: 'none',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    maxWidth: '720px',
  },
  // For what is read or filled in over the image of the trip: a background of its own.
  card: {
    padding: tokens.spacingHorizontalL,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusXLarge,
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
