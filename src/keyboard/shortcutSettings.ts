import { useSyncExternalStore } from 'react';
import { readSettings, writeSettings } from '../settings/settingsStorage';

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether the shortcuts are on, from the saved settings. They start on. */
export function areShortcutsEnabled(): boolean {
  return readSettings().shortcuts !== false;
}

/** Turns the shortcuts on or off, saves the choice, and tells everything that uses it. */
export function setShortcutsEnabled(enabled: boolean): void {
  writeSettings({ shortcuts: enabled });
  listeners.forEach((listener) => listener());
}

/** Whether the shortcuts are on, kept up to date. */
export function useShortcutsEnabled(): boolean {
  return useSyncExternalStore(subscribe, areShortcutsEnabled);
}
