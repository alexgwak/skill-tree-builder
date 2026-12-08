import { describe, expect, it } from 'vitest';
import { buildTree } from '../test/treeBuilders';
import { effectsOf, NO_EFFECTS } from './effects';

// a → b, a → c, and c also needs d.
const tree = buildTree({
  skills: ['a', 'b', 'c', 'd'],
  edges: [
    ['a', 'b'],
    ['a', 'c'],
    ['d', 'c'],
  ],
  unlocked: ['a'],
});

describe('effectsOf', () => {
  it('fills an unlocked skill, pulses along its edges and lights up what it freed', () => {
    expect(effectsOf(tree, { type: 'skill/unlocked', id: 'a', available: ['b'] })).toEqual({
      nodes: { a: { effect: 'unlocked', order: 0 }, b: { effect: 'available', order: 0 } },
      edges: { 'a->b': 'pulse', 'a->c': 'pulse' },
    });
  });

  it('drains a re-locked chain one skill after another', () => {
    expect(effectsOf(tree, { type: 'skill/relocked', ids: ['a', 'b', 'c'] }).nodes).toEqual({
      a: { effect: 'relocked', order: 0 },
      b: { effect: 'relocked', order: 1 },
      c: { effect: 'relocked', order: 2 },
    });
  });

  it('draws a new connection in, and drains what it re-locked', () => {
    expect(
      effectsOf(tree, {
        type: 'prerequisite/added',
        source: 'd',
        target: 'b',
        relock: { relocked: ['b'], required: ['d'] },
      }),
    ).toEqual({ nodes: { b: { effect: 'relocked', order: 0 } }, edges: { 'd->b': 'drawn' } });
  });

  it('pops a new skill in', () => {
    expect(effectsOf(tree, { type: 'skill/created', id: 'b' }).nodes).toEqual({
      b: { effect: 'created', order: 0 },
    });
  });

  it('jolts a refused skill', () => {
    expect(effectsOf(tree, { type: 'unlock/rejected', id: 'c', missing: ['d'] }).nodes).toEqual({
      c: { effect: 'rejected', order: 0 },
    });
  });

  it('shows the loop a refused connection would have closed', () => {
    expect(
      effectsOf(tree, {
        type: 'connection/rejected',
        reason: 'cycle',
        source: 'c',
        target: 'a',
        path: ['a', 'c'],
      }),
    ).toEqual({
      nodes: { a: { effect: 'rejected', order: 0 }, c: { effect: 'rejected', order: 0 } },
      edges: { 'a->c': 'rejected' },
    });
  });

  it('shows the existing edge for a repeated connection', () => {
    expect(
      effectsOf(tree, {
        type: 'connection/rejected',
        reason: 'duplicate',
        source: 'a',
        target: 'b',
      }).edges,
    ).toEqual({ 'a->b': 'rejected' });
  });

  it('plays nothing for changes with nothing left to show', () => {
    expect(effectsOf(tree, { type: 'skill/deleted', name: 'e' })).toBe(NO_EFFECTS);
    expect(effectsOf(tree, { type: 'tree/save-failed' })).toBe(NO_EFFECTS);
  });
});
