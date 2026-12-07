import { createContext } from 'react';
import type { ThemePreference } from './themePreference';
import type { ThemeName } from './themes';
import type { ThemeTokens } from './tokens';

export interface ThemeContextValue {
  /** What the user chose: a theme, or `'system'`. */
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  /** The theme in use, with `'system'` resolved to light or dark. */
  themeName: ThemeName;
  tokens: ThemeTokens;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);
