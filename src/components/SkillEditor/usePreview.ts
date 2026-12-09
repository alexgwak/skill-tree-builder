import { useCallback, useEffect, useState } from 'react';
import { intentKey, type PreviewIntent } from '../../domain/preview';

/** How long the pointer or focus must rest on something before its preview shows. */
export const PREVIEW_DELAY_MS = 120;

/**
 * Decides which preview to show, given the one asked for.
 *
 * - A preview shows only after `PREVIEW_DELAY_MS`, so moving the pointer across the canvas
 *   doesn't flash previews. `immediate` skips the wait, for previews tied to an open dialog.
 * - It hides as soon as it is no longer asked for.
 * - `dismiss()` hides the current preview until something else is asked for. Used right
 *   after acting: the preview of the next action (re-locking a skill that was just unlocked)
 *   would only distract.
 */
export function usePreview(requested: PreviewIntent | null, immediate = false) {
  const key = requested ? intentKey(requested) : null;
  const [shownKey, setShownKey] = useState<string | null>(null);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [previousKey, setPreviousKey] = useState(key);

  // A new request starts over: nothing shows until its delay has passed. Adjusting state
  // while rendering, as React recommends, avoids showing the old preview for a frame.
  if (key !== previousKey) {
    setPreviousKey(key);
    setShownKey(null);
    setDismissedKey(null);
  }

  useEffect(() => {
    if (key === null || immediate) {
      return;
    }
    const timer = setTimeout(() => setShownKey(key), PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [key, immediate]);

  const visible = key !== null && key !== dismissedKey && (immediate || shownKey === key);
  const dismiss = useCallback(() => setDismissedKey(key), [key]);
  return { preview: visible ? requested : null, dismiss };
}
