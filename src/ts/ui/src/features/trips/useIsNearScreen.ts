// Whether an element came close to what the user sees, so that what it shows is only loaded then.
import { useEffect, useRef, useState, type RefObject } from 'react';

/** How far around the screen: a little ahead of the user, who scrolls. */
const MARGIN = '300px';

/** Once near, it stays so. */
export function useIsNearScreen<T extends Element>(): readonly [ref: RefObject<T | null>, isNear: boolean] {
  const ref = useRef<T>(null);
  const [isNear, setIsNear] = useState(false);
  useEffect(() => {
    if (ref.current === null || isNear) {
      return;
    }
    // Both margins: the page scrolls inside the window, whose own margin would not count.
    const options: IntersectionObserverInit & { scrollMargin?: string } = { rootMargin: MARGIN, scrollMargin: MARGIN };
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setIsNear(true);
      }
    }, options);
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
    };
  }, [isNear]);
  return [ref, isNear];
}
