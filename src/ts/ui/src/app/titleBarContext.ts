import { createContext } from 'react';

/** The parts of the title bar the screens fill. */
export type TitleBarPart = 'pages' | 'server';

/** Where each part is on the page; null until the title bar is drawn. */
export type TitleBarParts = Readonly<Record<TitleBarPart, HTMLElement | null>>;

/** Undefined for a screen drawn without the window around it, as in tests. */
export const TitleBarContext = createContext<TitleBarParts | undefined>(undefined);
