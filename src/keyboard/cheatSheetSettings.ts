import { useSyncExternalStore } from 'react';
import { readSettings, writeSettings } from '../settings/settingsStorage';

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether the cheat sheet is pinned, from the saved settings. It starts unpinned. */
export function isCheatSheetPinned(): boolean {
  return readSettings().cheatSheet === true;
}

/** Pins or unpins the cheat sheet, saves the choice, and tells everything showing it. */
export function setCheatSheetPinned(pinned: boolean): void {
  writeSettings({ cheatSheet: pinned });
  listeners.forEach((listener) => listener());
}

/** Whether the keyboard cheat sheet is pinned to the canvas, kept up to date. */
export function useCheatSheetPinned(): boolean {
  return useSyncExternalStore(subscribe, isCheatSheetPinned);
}
