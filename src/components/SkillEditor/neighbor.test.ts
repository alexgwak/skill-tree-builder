import { describe, expect, it } from 'vitest';
import { buildTree } from '../../test/treeBuilders';
import { findNeighbor } from './neighbor';

// a → b → c; d and e on their own. buildTree places skills 200px apart in a row.
const tree = buildTree({
  skills: ['a', 'b', 'c', 'd', 'e'],
  edges: [
    ['a', 'b'],
    ['b', 'c'],
  ],
});

describe('findNeighbor', () => {
  it('prefers a prerequisite', () => {
    expect(findNeighbor(tree, 'b')).toBe('a');
  });

  it('falls back to a dependent', () => {
    expect(findNeighbor(tree, 'a')).toBe('b');
  });

  it('falls back to the nearest skill on the canvas', () => {
    expect(findNeighbor(tree, 'e')).toBe('d');
  });

  it('returns null for the only skill, or an unknown one', () => {
    expect(findNeighbor(buildTree({ skills: ['a'] }), 'a')).toBeNull();
    expect(findNeighbor(buildTree({ skills: [] }), 'missing')).toBeNull();
  });
});
