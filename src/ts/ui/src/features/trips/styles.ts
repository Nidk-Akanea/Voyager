// The layout shared by the screens of the trips: a page, a list without bullets, a row of fields and buttons.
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
  list: {
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
  row: {
    display: 'flex',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalS,
  },
});
