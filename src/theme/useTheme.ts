import { useContext } from 'react';
import { ThemeContext, type ThemeContextValue } from './ThemeContext';

/** The active theme and the user's preference. Must be used inside a `ThemeProvider`. */
export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error('useTheme must be used inside a ThemeProvider');
  }
  return value;
}
