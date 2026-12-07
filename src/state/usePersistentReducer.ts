import { useEffect, useReducer, useRef, type Dispatch } from 'react';

/** How long to wait after the last change before saving. */
export const SAVE_DELAY_MS = 300;

/**
 * `useReducer` that saves its state.
 *
 * Saves wait until changes stop for `delay` ms, so dragging a node writes once when the
 * drag ends instead of on every frame. A change that hasn't been saved yet is written
 * straight away when the page is hidden or closed, or the component unmounts, so a quick
 * change followed by closing the tab isn't lost.
 *
 * The initial state is not saved: it was just loaded, or is a default worth keeping
 * out of storage until the user changes something.
 */
export function usePersistentReducer<State, Action>(
  reducer: (state: State, action: Action) => State,
  init: () => State,
  save: (state: State) => void,
  delay = SAVE_DELAY_MS,
): [State, Dispatch<Action>] {
  const [state, dispatch] = useReducer(reducer, undefined, init);

  // The latest state, and the last state that was saved (or loaded), for the flush below.
  const latest = useRef(state);
  const saved = useRef(state);
  const saveRef = useRef(save);

  useEffect(() => {
    latest.current = state;
    saveRef.current = save;
  });

  useEffect(() => {
    if (state === saved.current) {
      return;
    }
    const timer = setTimeout(() => {
      // A flush may have saved this state already.
      if (saved.current !== state) {
        saved.current = state;
        saveRef.current(state);
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [state, delay]);

  useEffect(() => {
    const flush = () => {
      if (latest.current !== saved.current) {
        saved.current = latest.current;
        saveRef.current(latest.current);
      }
    };
    const flushIfHidden = () => {
      if (document.visibilityState === 'hidden') {
        flush();
      }
    };
    // `pagehide` covers closing and navigating away; `visibilitychange` covers mobile
    // browsers, which may discard a background tab without firing `pagehide`.
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flushIfHidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flushIfHidden);
      flush();
    };
  }, []);

  return [state, dispatch];
}
