// The first lines of the note of a wish, without its formatting: the rest is read in the note itself.
import { Caption1, makeStyles } from '@fluentui/react-components';

const useStyles = makeStyles({
  extract: {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: 3,
    overflow: 'hidden',
    whiteSpace: 'pre-line',
  },
});

/** Nothing when there is no note. */
export function WishNoteExtract({ note }: { readonly note: string }) {
  const styles = useStyles();
  return note === '' ? null : <Caption1 className={styles.extract}>{note}</Caption1>;
}
