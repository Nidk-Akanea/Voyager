// How a screen gives the whole window its ambience: the image behind it and the colors drawn from it.
import { createContext, useContext, useEffect } from 'react';

import type { Backdrop } from '@voyager/grpc-client';

export interface Ambience {
  readonly backdrop: Backdrop;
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

/** Gives the window an ambience for as long as the screen is there; undefined for the plain look of Voyager. */
export function useWindowAmbience(ambience: Ambience | undefined): void {
  const setAmbience = useContext(SetAmbienceContext);
  const { backdrop, presence } = ambience ?? {};
  useEffect(() => {
    setAmbience(backdrop === undefined || presence === undefined ? undefined : { backdrop, presence });
    return () => {
      setAmbience(undefined);
    };
  }, [setAmbience, backdrop, presence]);
}
