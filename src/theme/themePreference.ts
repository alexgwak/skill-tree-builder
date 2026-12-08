import { readSettings, writeSettings } from '../settings/settingsStorage';
import { themeNames, type ThemeName } from './themes';

/** A theme name, or `'system'` to follow the operating system's light/dark setting. */
export type ThemePreference = ThemeName | 'system';

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || themeNames.includes(value as ThemeName);
}

/** The saved preference, or `'system'` if none is saved or the saved data can't be read. */
export function loadThemePreference(): ThemePreference {
  const { theme } = readSettings();
  return isThemePreference(theme) ? theme : 'system';
}

/** Saves the preference. If storage is unavailable, it lasts only for this visit. */
export function saveThemePreference(preference: ThemePreference): void {
  writeSettings({ theme: preference });
}
