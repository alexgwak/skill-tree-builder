import { describe, expect, it } from 'vitest';
import { buildTree } from '../test/treeBuilders';
import { cueOf } from './sounds';

const tree = buildTree({ skills: ['a', 'b'], unlocked: ['a'] });

describe('cueOf', () => {
  it('plays a cue for each kind of change', () => {
    expect(cueOf(tree, { type: 'skill/created', id: 'b' })).toBe('create');
    expect(cueOf(tree, { type: 'skill/deleted', name: 'c' })).toBe('delete');
    expect(cueOf(tree, { type: 'skill/unlocked', id: 'a', available: [] })).toBe('unlock');
    expect(
      cueOf(tree, { type: 'prerequisite/added', source: 'a', target: 'b', relock: null }),
    ).toBe('connect');
  });

  it('tells a single re-lock from a cascade', () => {
    expect(cueOf(tree, { type: 'skill/relocked', ids: ['a'] })).toBe('relock');
    expect(cueOf(tree, { type: 'skill/relocked', ids: ['a', 'b'] })).toBe('cascade');
    expect(
      cueOf(tree, {
        type: 'prerequisite/added',
        source: 'b',
        target: 'a',
        relock: { relocked: ['a', 'b'], required: ['b'] },
      }),
    ).toBe('cascade');
  });

  it('celebrates unlocking the last skill', () => {
    const complete = buildTree({ skills: ['a'], unlocked: ['a'] });
    expect(cueOf(complete, { type: 'skill/unlocked', id: 'a', available: [] })).toBe(
      'treeComplete',
    );
  });

  it('plays the error cue for refusals and failures', () => {
    expect(cueOf(tree, { type: 'unlock/rejected', id: 'b', missing: ['a'] })).toBe('error');
    expect(cueOf(tree, { type: 'tree/save-failed' })).toBe('error');
  });

  it('stays quiet for edits that change no status', () => {
    expect(cueOf(tree, { type: 'skill/edited', id: 'a', relock: null })).toBeNull();
    expect(cueOf(tree, { type: 'tree/repaired' })).toBeNull();
  });
});
