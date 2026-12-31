// Reads the image a screen asks for. The one before stays until the next is ready, so that choosing among several never
// blinks; none is shown while there is nothing to keep.
import { useEffect, useState } from 'react';

import type { BackdropPalette } from './backdropPalette';
import { readBackdrop } from './readBackdrop';

export interface ReadBackdrop {
  readonly url: string;
  readonly palette: BackdropPalette;
}

export function useBackdropPalette(url: string | undefined): ReadBackdrop | undefined {
  const [read, setRead] = useState<ReadBackdrop>();
  if (url === undefined && read !== undefined) {
    // The next trip must not start with the image of this one.
    setRead(undefined);
  }

  useEffect(() => {
    if (url === undefined) {
      return;
    }
    let isWanted = true;
    readBackdrop(url).then(
      (palette) => {
        if (isWanted) {
          setRead({ url, palette });
        }
      },
      (error: unknown) => {
        // The page stays usable on its plain background.
        console.warn(
          `The image ${url} behind the trip could not be read:`,
          error instanceof Error ? error.message : error,
        );
        if (isWanted) {
          setRead(undefined);
        }
      },
    );
    return () => {
      isWanted = false;
    };
  }, [url]);

  return url === undefined ? undefined : read;
}
