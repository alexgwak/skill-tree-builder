import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { toCssVariables } from './cssVariables';
import { ThemeContext, type ThemeContextValue } from './ThemeContext';
import { loadThemePreference, saveThemePreference, type ThemePreference } from './themePreference';
import { themes, type ThemeName } from './themes';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** `matchMedia` is missing in some environments, such as jsdom in tests. */
function getDarkQuery(): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null;
}

/** The operating system's light/dark setting, kept up to date while the app is open. */
function useSystemTheme(): ThemeName {
  const [systemTheme, setSystemTheme] = useState<ThemeName>(() =>
    getDarkQuery()?.matches ? 'dark' : 'light',
  );

  useEffect(() => {
    const query = getDarkQuery();
    if (!query) {
      return;
    }
    const onChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return systemTheme;
}

/**
 * Provides the active theme and writes it to the root element as CSS custom properties,
 * so every stylesheet can use the tokens. Follows the system setting unless the user has
 * chosen a theme, which is saved.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState(loadThemePreference);
  const systemTheme = useSystemTheme();
  const themeName = preference === 'system' ? systemTheme : preference;
  const tokens = themes[themeName];

  // A layout effect runs before the browser paints, so the page never shows the wrong theme.
  useLayoutEffect(() => {
    const root = document.documentElement;
    for (const [name, value] of Object.entries(toCssVariables(tokens))) {
      root.style.setProperty(name, value);
    }
    root.style.colorScheme = tokens.colorScheme;
    root.dataset.theme = themeName;
  }, [themeName, tokens]);

  // Saved here rather than in an effect, so only the user's own choices are written.
  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    saveThemePreference(next);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ preference, setPreference, themeName, tokens }),
    [preference, setPreference, themeName, tokens],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}
