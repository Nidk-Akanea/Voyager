// Draws its children in a part of the title bar, from the screen that knows what goes there: the pages once the server
// answered, the server selector when there are several.
import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { TitleBarContext, type TitleBarPart } from './titleBarContext';

export function InTitleBar({ part, children }: { readonly part: TitleBarPart; readonly children: ReactNode }) {
  const parts = useContext(TitleBarContext);
  if (parts === undefined) {
    return children;
  }
  const place = parts[part];
  return place === null ? null : createPortal(children, place);
}
