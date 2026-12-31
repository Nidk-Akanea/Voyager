// The image behind the whole window, title bar included, over the color it is seen through.
import { makeStyles } from '@fluentui/react-components';
import { useContext } from 'react';

import { ShownBackdropContext } from './ambienceContext';

const useStyles = makeStyles({
  layer: {
    position: 'absolute',
    inset: 0,
    // Behind the page, whose window is a stacking context of its own.
    zIndex: -1,
  },
  image: {
    position: 'absolute',
    inset: 0,
    backgroundSize: 'cover',
    // A landscape loses its sky rather than its ground.
    backgroundPosition: 'center bottom',
    // Windows' high contrast asks for plain backgrounds, and gives its own colors.
    '@media (forced-colors: active)': {
      display: 'none',
    },
  },
});

export function WindowBackdrop() {
  const styles = useStyles();
  const backdrop = useContext(ShownBackdropContext);
  if (backdrop === undefined) {
    return null;
  }
  return (
    <div className={styles.layer} style={{ backgroundColor: backdrop.background }} aria-hidden>
      {backdrop.opacity > 0 && (
        <div
          className={styles.image}
          data-testid="window-backdrop"
          style={{ backgroundImage: `url("${backdrop.url}")`, opacity: backdrop.opacity }}
        />
      )}
    </div>
  );
}
