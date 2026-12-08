import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from './ThemeProvider';
import { SETTINGS_KEY } from '../settings/settingsStorage';
import { themes } from './themes';
import { useTheme } from './useTheme';

/** A stand-in for `window.matchMedia` whose dark-mode setting can be changed. */
function fakeSystemTheme(initiallyDark: boolean) {
  let matches = initiallyDark;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return matches;
    },
    media: query,
    addEventListener: (_type: 'change', listener: (event: MediaQueryListEvent) => void) =>
      listeners.add(listener),
    removeEventListener: (_type: 'change', listener: (event: MediaQueryListEvent) => void) =>
      listeners.delete(listener),
  }));
  return {
    setDark(dark: boolean) {
      matches = dark;
      act(() => {
        for (const listener of listeners) {
          listener({ matches: dark } as MediaQueryListEvent);
        }
      });
    },
  };
}

/** Shows the theme in use and lets the test pick a preference. */
function ThemeProbe() {
  const { preference, setPreference, themeName } = useTheme();
  return (
    <>
      <p>
        {preference} → {themeName}
      </p>
      <button type="button" onClick={() => setPreference('dark')}>
        Dark
      </button>
      <button type="button" onClick={() => setPreference('system')}>
        System
      </button>
    </>
  );
}

function renderWithTheme() {
  return render(
    <ThemeProvider>
      <ThemeProbe />
    </ThemeProvider>,
  );
}

const root = document.documentElement;

beforeEach(() => {
  fakeSystemTheme(false);
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ThemeProvider', () => {
  it('writes the theme to the root element as CSS custom properties', () => {
    renderWithTheme();

    expect(root.dataset.theme).toBe('light');
    expect(root.style.colorScheme).toBe('light');
    expect(root.style.getPropertyValue('--color-text')).toBe(themes.light.color.text);
  });

  it('follows the system setting, including changes while open', () => {
    const system = fakeSystemTheme(true);
    renderWithTheme();
    expect(screen.getByText('system → dark')).toBeInTheDocument();
    expect(root.style.getPropertyValue('--color-text')).toBe(themes.dark.color.text);

    system.setDark(false);
    expect(screen.getByText('system → light')).toBeInTheDocument();

    system.setDark(true);
    expect(screen.getByText('system → dark')).toBeInTheDocument();
  });

  it('uses a saved preference over the system setting', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme: 'dark' }));
    const system = fakeSystemTheme(false);
    renderWithTheme();
    expect(screen.getByText('dark → dark')).toBeInTheDocument();

    system.setDark(false);
    expect(screen.getByText('dark → dark')).toBeInTheDocument();
  });

  it('applies and saves a chosen preference', async () => {
    const user = userEvent.setup();
    renderWithTheme();

    await user.click(screen.getByRole('button', { name: 'Dark' }));
    expect(screen.getByText('dark → dark')).toBeInTheDocument();
    expect(root.dataset.theme).toBe('dark');
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toEqual({ theme: 'dark' });

    await user.click(screen.getByRole('button', { name: 'System' }));
    expect(screen.getByText('system → light')).toBeInTheDocument();
  });

  it('does not save anything until the user chooses', () => {
    renderWithTheme();
    expect(localStorage.getItem(SETTINGS_KEY)).toBeNull();
  });

  it('falls back to light where matchMedia is missing', () => {
    vi.stubGlobal('matchMedia', undefined);
    renderWithTheme();
    expect(screen.getByText('system → light')).toBeInTheDocument();
  });
});

describe('useTheme', () => {
  it('throws outside a ThemeProvider', () => {
    // React logs the thrown error; keep the test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<ThemeProbe />)).toThrow('useTheme must be used inside a ThemeProvider');
  });
});
