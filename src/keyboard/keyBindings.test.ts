import { describe, expect, it } from 'vitest';
import { describeKeys, isShortcut, KEY_BINDINGS, keyBindingsIn, matchesKey } from './keyBindings';

describe('matchesKey', () => {
  it('matches a letter in either case', () => {
    expect(matchesKey('addSkill', { key: 'n' })).toBe(true);
    expect(matchesKey('addSkill', { key: 'N' })).toBe(true);
    expect(matchesKey('addSkill', { key: 'm' })).toBe(false);
  });

  it('matches any of a binding’s keys', () => {
    expect(matchesKey('zoomIn', { key: '+' })).toBe(true);
    expect(matchesKey('zoomIn', { key: '=' })).toBe(true);
    expect(matchesKey('activateSkill', { key: 'Enter' })).toBe(true);
    expect(matchesKey('activateSkill', { key: ' ' })).toBe(true);
    expect(matchesKey('deleteSkill', { key: 'Backspace' })).toBe(true);
  });

  it('matches named keys exactly', () => {
    expect(matchesKey('dismiss', { key: 'Escape' })).toBe(true);
    expect(matchesKey('dismiss', { key: 'escape' })).toBe(false);
  });
});

describe('keyBindingsIn', () => {
  it('gives each scope its own keys', () => {
    expect(keyBindingsIn('anywhere').map((binding) => binding.display)).toEqual([
      '/',
      'N',
      'S',
      '+',
      '-',
      'F',
      'M',
      '?',
      'Esc',
    ]);
    expect(keyBindingsIn('search')).toEqual([KEY_BINDINGS.goToMatch]);
  });

  it('never uses the same key twice in a scope', () => {
    for (const scope of ['anywhere', 'edit', 'play', 'search'] as const) {
      const keys = keyBindingsIn(scope).flatMap((binding) => binding.keys);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});

describe('isShortcut', () => {
  it('is true for single characters that work anywhere, and for nothing else', () => {
    expect(isShortcut(KEY_BINDINGS.addSkill)).toBe(true);
    expect(isShortcut(KEY_BINDINGS.zoomIn)).toBe(true);
    expect(isShortcut(KEY_BINDINGS.dismiss)).toBe(false);
    expect(isShortcut(KEY_BINDINGS.deleteSkill)).toBe(false);
  });
});

describe('describeKeys', () => {
  it('says what each key of a scope does', () => {
    expect(describeKeys('edit')).toBe('Enter or Space: Edit. Arrow keys: Move. Delete: Delete.');
    expect(describeKeys('play')).toBe('Enter or Space: Unlock or re-lock.');
  });
});
