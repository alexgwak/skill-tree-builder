import { type RefObject, useLayoutEffect, useState } from 'react';
import { type Insets, NO_INSETS } from '../SkillCanvas/viewport';

function sameInsets(a: Insets, b: Insets): boolean {
  return a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left;
}

/**
 * How far each edge of `view` is from the same edge of `container`, in whole pixels, kept
 * up to date as either changes size.
 *
 * The editor uses it to find what the floating panels cover: `container` is the whole
 * canvas, and `view` an empty element the layout places in the space the panels leave.
 */
export function useViewInsets(
  container: RefObject<HTMLElement | null>,
  view: RefObject<HTMLElement | null>,
): Insets {
  const [insets, setInsets] = useState<Insets>(NO_INSETS);

  useLayoutEffect(() => {
    const outerElement = container.current;
    const innerElement = view.current;
    if (!outerElement || !innerElement) {
      return;
    }
    const measure = () => {
      const outer = outerElement.getBoundingClientRect();
      const inner = innerElement.getBoundingClientRect();
      const next = {
        top: Math.round(inner.top - outer.top),
        right: Math.round(outer.right - inner.right),
        bottom: Math.round(outer.bottom - inner.bottom),
        left: Math.round(inner.left - outer.left),
      };
      // Keeps the same object while nothing moves, so nothing that depends on it reruns.
      setInsets((current) => (sameInsets(current, next) ? current : next));
    };
    // Measured once before the first paint, so the canvas fits the tree in the right place.
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outerElement);
    observer.observe(innerElement);
    return () => observer.disconnect();
  }, [container, view]);

  return insets;
}
