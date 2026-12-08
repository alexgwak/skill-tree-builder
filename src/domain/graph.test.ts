import { describe, expect, it } from 'vitest';
import { buildTree } from '../test/treeBuilders';
import {
  diffStatuses,
  findPath,
  getAncestors,
  getDependentIds,
  getDescendants,
  getMissingPrerequisites,
  getNewlyAvailable,
  getPrerequisiteIds,
  getRelockCascade,
  getStatus,
  getStatuses,
  prerequisiteId,
  validateConnection,
} from './graph';

//   b
//  ↗ ↘
// a   d    e (no connections)
//  ↘ ↗
//   c
const diamondSpec = {
  skills: ['a', 'b', 'c', 'd', 'e'],
  edges: [
    ['a', 'b'],
    ['a', 'c'],
    ['b', 'd'],
    ['c', 'd'],
  ] satisfies [string, string][],
};
const diamondTree = buildTree(diamondSpec);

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

describe('status', () => {
  // The diamond with a and b unlocked: c is available, d still needs c.
  const progressTree = buildTree({
    skills: ['a', 'b', 'c', 'd', 'e'],
    edges: [
      ['a', 'b'],
      ['a', 'c'],
      ['b', 'd'],
      ['c', 'd'],
    ],
    unlocked: ['a', 'b'],
  });

  it('marks unlocked skills as unlocked', () => {
    expect(getStatus(progressTree, 'a')).toBe('unlocked');
  });

  it('marks a skill available when all its prerequisites are unlocked', () => {
    expect(getStatus(progressTree, 'c')).toBe('available');
  });

  it('marks a skill with no prerequisites as available', () => {
    expect(getStatus(progressTree, 'e')).toBe('available');
  });

  it('marks a skill locked when any prerequisite is not unlocked', () => {
    expect(getStatus(progressTree, 'd')).toBe('locked');
    expect(getMissingPrerequisites(progressTree, 'd')).toEqual(['c']);
  });

  it('throws for an unknown skill', () => {
    expect(() => getStatus(progressTree, 'missing')).toThrow('Unknown skill: missing');
  });

  it('computes every status at once, matching getStatus', () => {
    const statuses = getStatuses(progressTree);
    expect(statuses).toEqual({
      a: 'unlocked',
      b: 'unlocked',
      c: 'available',
      d: 'locked',
      e: 'available',
    });
    for (const id of Object.keys(progressTree.skills)) {
      expect(statuses[id]).toBe(getStatus(progressTree, id));
    }
  });
});

describe('getRelockCascade', () => {
  // a → b → c → d, all unlocked except d.
  const chain = buildTree({
    skills: ['a', 'b', 'c', 'd'],
    edges: [
      ['a', 'b'],
      ['b', 'c'],
      ['c', 'd'],
    ],
    unlocked: ['a', 'b', 'c'],
  });

  it('returns the skill and its unlocked dependents, nearest first', () => {
    expect(getRelockCascade(chain, 'a')).toEqual(['a', 'b', 'c']);
  });

  it('returns only the skill when nothing unlocked depends on it', () => {
    expect(getRelockCascade(chain, 'c')).toEqual(['c']);
  });

  it('returns nothing for a skill that is not unlocked', () => {
    expect(getRelockCascade(chain, 'd')).toEqual([]);
    expect(getRelockCascade(chain, 'missing')).toEqual([]);
  });
});

describe('getNewlyAvailable', () => {
  // The diamond with a unlocked: b and c are available, d needs both.
  const tree = buildTree({ ...diamondSpec, unlocked: ['a'] });
  // The same with c unlocked too: d needs only b now.
  const withC = buildTree({ ...diamondSpec, unlocked: ['a', 'c'] });

  it('returns dependents whose only missing prerequisite is the skill', () => {
    expect(getNewlyAvailable(diamondTree, 'a')).toEqual(['b', 'c']);
    expect(getNewlyAvailable(withC, 'b')).toEqual(['d']);
  });

  it('leaves out dependents that still need other skills', () => {
    expect(getNewlyAvailable(tree, 'b')).toEqual([]);
  });

  it('returns nothing for a skill that is not available', () => {
    expect(getNewlyAvailable(tree, 'a')).toEqual([]);
    expect(getNewlyAvailable(tree, 'd')).toEqual([]);
    expect(getNewlyAvailable(tree, 'missing')).toEqual([]);
  });

  it('matches what unlocking the skill actually changes', () => {
    const unlocked = buildTree({ ...diamondSpec, unlocked: ['a', 'b', 'c'] });
    const becameAvailable = diffStatuses(withC, unlocked)
      .filter((change) => change.to === 'available')
      .map((change) => change.id);
    expect(becameAvailable).toEqual(['d']);
    expect(getNewlyAvailable(withC, 'b')).toEqual(becameAvailable);
  });
});

describe('diffStatuses', () => {
  // a → b, and c on its own; nothing unlocked.
  const before = buildTree({
    skills: ['a', 'b', 'c'],
    edges: [['a', 'b']],
  });

  it('returns nothing when no status changed', () => {
    expect(diffStatuses(before, before)).toEqual([]);
  });

  it('reports changed statuses, including knock-on changes', () => {
    const after = buildTree({
      skills: ['a', 'b', 'c'],
      edges: [['a', 'b']],
      unlocked: ['a'],
    });
    expect(diffStatuses(before, after)).toEqual([
      { id: 'a', from: 'available', to: 'unlocked' },
      { id: 'b', from: 'locked', to: 'available' },
    ]);
  });

  it('reports added and removed skills', () => {
    const after = buildTree({
      skills: ['a', 'b', 'd'],
      edges: [['a', 'b']],
    });
    expect(diffStatuses(before, after)).toEqual([
      { id: 'c', from: 'available', to: null },
      { id: 'd', from: null, to: 'available' },
    ]);
  });
});
