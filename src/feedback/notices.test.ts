import { describe, expect, it } from 'vitest';
import { buildTree } from '../test/treeBuilders';
import { describeEvent } from './notices';

// a → b → c, a → d; a and b unlocked.
const tree = buildTree({
  skills: ['a', 'b', 'c', 'd'],
  edges: [
    ['a', 'b'],
    ['b', 'c'],
    ['a', 'd'],
  ],
  unlocked: ['a', 'b'],
});

describe('describeEvent', () => {
  it('announces routine changes without a toast', () => {
    expect(describeEvent(tree, { type: 'skill/created', id: 'c' })).toEqual({
      message: 'Added c.',
      tone: 'info',
      toast: false,
    });
    expect(describeEvent(tree, { type: 'skill/edited', id: 'c', relock: null }).message).toBe(
      'Saved c.',
    );
    expect(describeEvent(tree, { type: 'skill/deleted', name: 'e' }).message).toBe('Deleted e.');
    expect(
      describeEvent(tree, { type: 'prerequisite/added', source: 'a', target: 'c', relock: null })
        .message,
    ).toBe('a is now a prerequisite of c.');
  });

  it('says a prerequisite was removed, and when that made the skill available', () => {
    const removed = { type: 'prerequisite/removed', source: 'a', target: 'c' } as const;
    expect(describeEvent(tree, { ...removed, available: false }).message).toBe(
      'a is no longer a prerequisite of c.',
    );
    expect(describeEvent(tree, { ...removed, available: true }).message).toBe(
      'a is no longer a prerequisite of c, which is now available.',
    );
  });

  it('says which skills an unlock made available', () => {
    expect(describeEvent(tree, { type: 'skill/unlocked', id: 'b', available: ['c'] }).message).toBe(
      'Unlocked b. c is now available.',
    );
    expect(
      describeEvent(tree, { type: 'skill/unlocked', id: 'a', available: ['b', 'd'] }).message,
    ).toBe('Unlocked a. b and d are now available.');
    expect(describeEvent(tree, { type: 'skill/unlocked', id: 'b', available: [] }).message).toBe(
      'Unlocked b.',
    );
  });

  it('celebrates unlocking the last skill', () => {
    const complete = buildTree({ skills: ['a', 'b'], unlocked: ['a', 'b'] });
    expect(describeEvent(complete, { type: 'skill/unlocked', id: 'b', available: [] })).toEqual({
      message: 'Unlocked b. Every skill is unlocked!',
      tone: 'success',
      toast: true,
    });
  });

  it('counts the skills a re-lock took with it', () => {
    expect(describeEvent(tree, { type: 'skill/relocked', ids: ['c'] }).message).toBe(
      'Re-locked c.',
    );
    expect(describeEvent(tree, { type: 'skill/relocked', ids: ['b', 'c'] }).message).toBe(
      'Re-locked b and 1 skill that depends on it.',
    );
    expect(describeEvent(tree, { type: 'skill/relocked', ids: ['a', 'b', 'c'] }).message).toBe(
      'Re-locked a and 2 skills that depend on it.',
    );
  });

  it('explains a re-lock caused by a new prerequisite, in a toast', () => {
    expect(
      describeEvent(tree, {
        type: 'prerequisite/added',
        source: 'd',
        target: 'b',
        relock: { relocked: ['b', 'c'], required: ['d'] },
      }),
    ).toEqual({
      message: 'b and 1 skill that depends on it were re-locked: d is now required.',
      tone: 'warning',
      toast: true,
    });
    expect(
      describeEvent(tree, {
        type: 'skill/edited',
        id: 'b',
        relock: { relocked: ['b'], required: ['c', 'd'] },
      }).message,
    ).toBe('b was re-locked: c and d are now required.');
  });

  it('explains refused actions in a toast', () => {
    expect(describeEvent(tree, { type: 'unlock/rejected', id: 'c', missing: ['b'] })).toEqual({
      message: 'c is locked. Unlock b first.',
      tone: 'warning',
      toast: true,
    });
    expect(
      describeEvent(tree, {
        type: 'connection/rejected',
        reason: 'cycle',
        source: 'c',
        target: 'a',
        path: ['a', 'b', 'c'],
      }),
    ).toEqual({
      message: 'Can’t make c a prerequisite of a: c already depends on a.',
      tone: 'error',
      toast: true,
    });
    expect(
      describeEvent(tree, {
        type: 'connection/rejected',
        reason: 'duplicate',
        source: 'a',
        target: 'b',
      }).message,
    ).toBe('a is already a prerequisite of b.');
  });

  it('counts the skills matching a search', () => {
    expect(describeEvent(tree, { type: 'search/matched', count: 0 }).message).toBe(
      'No skills match.',
    );
    expect(describeEvent(tree, { type: 'search/matched', count: 1 }).message).toBe(
      '1 skill matches.',
    );
    expect(describeEvent(tree, { type: 'search/matched', count: 3 })).toEqual({
      message: '3 skills match.',
      tone: 'info',
      toast: false,
    });
  });

  it.each([
    ['tree/load-failed', 'error'],
    ['tree/repaired', 'warning'],
    ['tree/save-failed', 'error'],
  ] as const)('reports %s in a toast', (type, tone) => {
    expect(describeEvent(tree, { type })).toMatchObject({ tone, toast: true });
  });
});
