import { afterEach, describe, expect, it, vi } from 'vitest';
import { SETTINGS_KEY } from '../settings/settingsStorage';
import { loadThemePreference, saveThemePreference } from './themePreference';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('loadThemePreference', () => {
  it('defaults to following the system', () => {
    expect(loadThemePreference()).toBe('system');
  });

  it('returns a saved preference', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme: 'dark' }));
    expect(loadThemePreference()).toBe('dark');
  });

  it.each([
    ['an unknown theme', JSON.stringify({ theme: 'neon' })],
    ['a non-object', JSON.stringify(['dark'])],
    ['invalid JSON', '{not json'],
  ])('falls back to the system for %s', (_case, raw) => {
    localStorage.setItem(SETTINGS_KEY, raw);
    expect(loadThemePreference()).toBe('system');
  });

  it('falls back to the system when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    expect(loadThemePreference()).toBe('system');
  });
});

describe('saveThemePreference', () => {
  it('saves the preference', () => {
    saveThemePreference('light');
    expect(loadThemePreference()).toBe('light');
  });

  it('keeps the other settings', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ sound: true, theme: 'dark' }));
    saveThemePreference('system');
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toEqual({
      sound: true,
      theme: 'system',
    });
  });

  it('replaces corrupt settings', () => {
    localStorage.setItem(SETTINGS_KEY, '{not json');
    saveThemePreference('dark');
    expect(loadThemePreference()).toBe('dark');
  });

  it('does not throw when storage is full', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => saveThemePreference('dark')).not.toThrow();
  });
});
