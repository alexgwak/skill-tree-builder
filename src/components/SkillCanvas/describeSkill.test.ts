import { describe, expect, it } from 'vitest';
import { getStatus } from '../../domain/graph';
import type { TreeState } from '../../domain/types';
import { buildTree } from '../../test/treeBuilders';
import { describeSkill } from './describeSkill';

const describeIn = (tree: TreeState, id: string) => describeSkill(tree, id, getStatus(tree, id));

// a → c ← b, c → d
const spec = {
  skills: ['a', 'b', 'c', 'd'],
  edges: [
    ['a', 'c'],
    ['b', 'c'],
    ['c', 'd'],
  ] satisfies [string, string][],
};

describe('describeSkill', () => {
  it('says what a locked skill still needs', () => {
    expect(describeIn(buildTree({ ...spec, unlocked: ['a'] }), 'c')).toBe(
      '1 of 2 prerequisites unlocked. Unlock b first.',
    );
    expect(describeIn(buildTree(spec), 'd')).toBe('0 of 1 prerequisite unlocked. Unlock c first.');
  });

  it('says what unlocking an available skill would make available', () => {
    const tree = buildTree({ ...spec, unlocked: ['a', 'b'] });
    expect(describeIn(tree, 'c')).toBe(
      '2 of 2 prerequisites unlocked. Unlocking makes d available.',
    );
    expect(describeIn(buildTree(spec), 'a')).toBe('No prerequisites.');
  });

  it('says what re-locking an unlocked skill would also re-lock', () => {
    const tree = buildTree({ ...spec, unlocked: ['a', 'b', 'c', 'd'] });
    expect(describeIn(tree, 'a')).toBe('No prerequisites. Re-locking also re-locks c and d.');
    expect(describeIn(tree, 'd')).toBe('1 of 1 prerequisite unlocked.');
  });

  it('sums up long lists of skills', () => {
    const ids = ['b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const tree = buildTree({
      skills: ['a', ...ids],
      edges: ids.map((id): [string, string] => ['a', id]),
    });
    expect(describeIn(tree, 'a')).toBe(
      'No prerequisites. Unlocking makes b, c, d, e, f, and 2 more available.',
    );
  });
});
