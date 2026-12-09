import { useEffect, useRef } from 'react';
import { matchesKey } from './keyBindings';

/**
 * What Escape dismisses, in the order it appeared: the selected skill's details, a search,
 * focus in the search field. Escape dismisses only the latest, wherever focus is, so
 * pressing it again and again steps back through what the user did, one thing at a time.
 *
 * A dialog or a tooltip that is open takes Escape first, and handles it itself.
 */
interface Layer {
  dismiss: () => void;
}

const layers: Layer[] = [];

/** Whether something that handles Escape on its own is open. */
function isHandledElsewhere(): boolean {
  return document.querySelector('dialog[open], [role="tooltip"]') !== null;
}

function onKeyDown(event: KeyboardEvent): void {
  const latest = layers.at(-1);
  if (!latest || !matchesKey('dismiss', event) || event.repeat || isHandledElsewhere()) {
    return;
  }
  // Nothing else gets this Escape: one press dismisses one thing.
  event.preventDefault();
  event.stopPropagation();
  latest.dismiss();
}

function add(layer: Layer): void {
  if (layers.length === 0) {
    // In the capture phase, so it runs before any component's own key handling.
    document.addEventListener('keydown', onKeyDown, true);
  }
  layers.push(layer);
}

function remove(layer: Layer): void {
  const index = layers.indexOf(layer);
  if (index !== -1) {
    layers.splice(index, 1);
  }
  if (layers.length === 0) {
    document.removeEventListener('keydown', onKeyDown, true);
  }
}

/**
 * While `active`, Escape runs `dismiss`, once everything that appeared after this has been
 * dismissed.
 *
 * It takes its place in the order when `active` becomes true. Pass `renewedBy` to take a
 * new place, as the latest, whenever that value changes: such as the selected skill's id,
 * so selecting another skill counts as something new.
 */
export function useEscapeLayer(active: boolean, dismiss: () => void, renewedBy?: unknown): void {
  // The latest `dismiss`, without taking a new place each time it changes.
  const dismissRef = useRef(dismiss);
  useEffect(() => {
    dismissRef.current = dismiss;
  });

  useEffect(() => {
    if (!active) {
      return;
    }
    const layer: Layer = { dismiss: () => dismissRef.current() };
    add(layer);
    return () => remove(layer);
  }, [active, renewedBy]);
}
