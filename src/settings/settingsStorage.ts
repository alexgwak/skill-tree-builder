/**
 * Where the user's settings are saved: one object shared by every part of the app. Each
 * part owns its own keys (the theme, sound, haptics) and keeps the others when it writes.
 */
export const SETTINGS_KEY = 'skill-tree-builder:settings';

/** The saved settings, or none if nothing is saved or it can't be read. Never throws. */
export function readSettings(): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    // Storage blocked or corrupt data: start from no settings.
    return {};
  }
}

/**
 * Saves `changes` over the saved settings, keeping the rest. If storage is full or
 * blocked, the change lasts only for this visit: not worth interrupting the user over.
 */
export function writeSettings(changes: Record<string, unknown>): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...readSettings(), ...changes }));
  } catch {
    // See above.
  }
}
