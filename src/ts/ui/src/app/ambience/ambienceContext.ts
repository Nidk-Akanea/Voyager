// How a screen gives the whole window its ambience: the image behind it and the colors drawn from it.
import { createContext, useContext, useEffect } from 'react';

/** An image to put behind the page. */
export interface BackdropImage {
  /** What tells it from the others, and names it in the logs: the address of a picture of the group is its content. */
  readonly id: string;
  readonly url: string;
}

export interface Ambience {
  /** `loading`: on its way. Undefined when there is none to show: the page is plain. */
  readonly image: BackdropImage | 'loading' | undefined;
  /** How visible the image is, in percent of what reading allows. */
  readonly presence: number;
}

/** What the window draws behind the page: an image and its opacity, over a color. */
export interface ShownBackdrop {
  readonly url: string;
  readonly opacity: number;
  readonly background: string;
}

/** Does nothing for a screen drawn without the window around it, as in tests. */
export const SetAmbienceContext = createContext<(ambience: Ambience | undefined) => void>(() => undefined);

/** Undefined for a plain page. */
export const ShownBackdropContext = createContext<ShownBackdrop | undefined>(undefined);

/**
 * The address of the same image, for what shows it elsewhere on the page: it stays the same when the user changes how
 * visible the image is.
 */
export const BackdropUrlContext = createContext<string | undefined>(undefined);

/**
 * Gives the window an ambience for as long as the screen is there; undefined for the one the window has by itself. The
 * image must be the same object from one rendering to the next.
 */
export function useWindowAmbience(ambience: Ambience | undefined): void {
  const setAmbience = useContext(SetAmbienceContext);
  const { image, presence } = ambience ?? {};
  useEffect(() => {
    setAmbience(presence === undefined ? undefined : { image, presence });
    return () => {
      setAmbience(undefined);
    };
  }, [setAmbience, image, presence]);
}
