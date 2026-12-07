import { themeNames, type ThemeName } from './themes';

/** A theme name, or `'system'` to follow the operating system's light/dark setting. */
export type ThemePreference = ThemeName | 'system';

/** Shared with the other settings (sound, haptics), so writes keep the keys they don't own. */
export const SETTINGS_KEY = 'skill-tree-builder:settings';

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || themeNames.includes(value as ThemeName);
}

function readSettings(): Record<string, unknown> {
  const raw = localStorage.getItem(SETTINGS_KEY);
  const parsed: unknown = raw === null ? null : JSON.parse(raw);
  return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
}

/** The saved preference, or `'system'` if none is saved or the saved data can't be read. */
export function loadThemePreference(): ThemePreference {
  try {
    const { theme } = readSettings();
    return isThemePreference(theme) ? theme : 'system';
  } catch {
    // Storage blocked or corrupt data: fall back to the default.
    return 'system';
  }
}

/** Saves the preference. If storage is unavailable, it lasts only for this visit. */
export function saveThemePreference(preference: ThemePreference): void {
  let settings: Record<string, unknown>;
  try {
    settings = readSettings();
  } catch {
    settings = {};
  }
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...settings, theme: preference }));
  } catch {
    // Storage full or blocked. Not worth interrupting the user over a theme choice.
  }
}
