import { describe, expect, it } from 'vitest';
import { buildTree } from '../test/treeBuilders';
import {
  findPath,
  getAncestors,
  getDependentIds,
  getDescendants,
  getPrerequisiteIds,
  prerequisiteId,
  validateConnection,
} from './graph';

//   b
//  ↗ ↘
// a   d    e (no connections)
//  ↘ ↗
//   c
const diamondTree = buildTree({
  skills: ['a', 'b', 'c', 'd', 'e'],
  edges: [
    ['a', 'b'],
    ['a', 'c'],
    ['b', 'd'],
    ['c', 'd'],
  ],
});

describe('prerequisiteId', () => {
  it('derives the edge id from its endpoints', () => {
    expect(prerequisiteId('a', 'b')).toBe('a->b');
  });
});

describe('direct neighbors', () => {
  it('lists direct prerequisites', () => {
    expect(getPrerequisiteIds(diamondTree, 'd')).toEqual(['b', 'c']);
    expect(getPrerequisiteIds(diamondTree, 'a')).toEqual([]);
  });

  it('lists direct dependents', () => {
    expect(getDependentIds(diamondTree, 'a')).toEqual(['b', 'c']);
    expect(getDependentIds(diamondTree, 'd')).toEqual([]);
  });
});

describe('getAncestors', () => {
  it('returns every prerequisite, direct or indirect, nearest first and without repeats', () => {
    expect(getAncestors(diamondTree, 'd')).toEqual(['b', 'c', 'a']);
  });

  it('returns nothing for a root skill or an unknown id', () => {
    expect(getAncestors(diamondTree, 'a')).toEqual([]);
    expect(getAncestors(diamondTree, 'missing')).toEqual([]);
  });
});

describe('getDescendants', () => {
  it('returns every dependent, direct or indirect, nearest first and without repeats', () => {
    expect(getDescendants(diamondTree, 'a')).toEqual(['b', 'c', 'd']);
  });

  it('returns nothing for a leaf or an unconnected skill', () => {
    expect(getDescendants(diamondTree, 'd')).toEqual([]);
    expect(getDescendants(diamondTree, 'e')).toEqual([]);
  });
});

describe('findPath', () => {
  it('finds the shortest path along prerequisite edges', () => {
    expect(findPath(diamondTree, 'a', 'd')).toEqual(['a', 'b', 'd']);
  });

  it('only follows edges forwards', () => {
    expect(findPath(diamondTree, 'd', 'a')).toBeNull();
  });

  it('returns null when there is no path', () => {
    expect(findPath(diamondTree, 'a', 'e')).toBeNull();
  });

  it('returns a single-skill path from a skill to itself', () => {
    expect(findPath(diamondTree, 'b', 'b')).toEqual(['b']);
  });
});

describe('validateConnection', () => {
  it('accepts a new edge that keeps the tree acyclic', () => {
    expect(validateConnection(diamondTree, 'e', 'd')).toEqual({ ok: true });
    expect(validateConnection(diamondTree, 'a', 'd')).toEqual({ ok: true });
  });

  it('rejects an edge that would close a loop, returning the existing path', () => {
    expect(validateConnection(diamondTree, 'd', 'a')).toEqual({
      ok: false,
      reason: 'cycle',
      path: ['a', 'b', 'd'],
    });
  });

  it('rejects reversing an existing edge', () => {
    expect(validateConnection(diamondTree, 'b', 'a')).toEqual({
      ok: false,
      reason: 'cycle',
      path: ['a', 'b'],
    });
  });

  it('rejects a skill as its own prerequisite', () => {
    expect(validateConnection(diamondTree, 'b', 'b')).toEqual({
      ok: false,
      reason: 'self',
    });
  });

  it('rejects a duplicate edge', () => {
    expect(validateConnection(diamondTree, 'a', 'b')).toEqual({
      ok: false,
      reason: 'duplicate',
    });
  });

  it('rejects unknown skills, including prototype keys', () => {
    expect(validateConnection(diamondTree, 'a', 'missing')).toEqual({
      ok: false,
      reason: 'missing-skill',
    });
    expect(validateConnection(diamondTree, 'toString', 'a')).toEqual({
      ok: false,
      reason: 'missing-skill',
    });
  });
});
