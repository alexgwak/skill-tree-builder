import { describe, expect, it } from 'vitest';
import { buildTree } from '../test/treeBuilders';
import type { TreeState } from './types';
import { searchSkills } from './search';

/** a → b → c, d → c, and e on its own, with readable names. */
function tree(): TreeState {
  const built = buildTree({
    skills: ['a', 'b', 'c', 'd', 'e'],
    edges: [
      ['a', 'b'],
      ['b', 'c'],
      ['d', 'c'],
    ],
  });
  const names: Record<string, string> = {
    a: 'Skill A',
    b: 'Skill B',
    c: 'Final C',
    d: 'Skill D',
    e: 'Extra E',
  };
  return {
    ...built,
    skills: Object.fromEntries(
      Object.entries(built.skills).map(([id, skill]) => [id, { ...skill, name: names[id] ?? id }]),
    ),
  };
}

describe('searchSkills', () => {
  it('returns nothing for a blank search', () => {
    expect(searchSkills(tree(), '')).toBeNull();
    expect(searchSkills(tree(), '   ')).toBeNull();
  });

  it('matches names containing the text, ignoring case and surrounding spaces', () => {
    expect(searchSkills(tree(), '  final c ')?.matches).toEqual(['c']);
    expect(searchSkills(tree(), 'SKILL')?.matches).toEqual(['a', 'b', 'd']);
  });

  it('marks every skill a match depends on as its path, and fades the rest', () => {
    const result = searchSkills(tree(), 'final');
    expect(result?.skills).toEqual({
      a: 'path',
      b: 'path',
      c: 'match',
      d: 'path',
      e: 'dimmed',
    });
    expect([...(result?.edges ?? [])].sort()).toEqual(['a->b', 'b->c', 'd->c']);
  });

  it('keeps a match that another match depends on as a match', () => {
    const result = searchSkills(tree(), 'skill b');
    expect(result?.skills.b).toBe('match');
    expect(result?.skills.a).toBe('path');
    expect([...(result?.edges ?? [])]).toEqual(['a->b']);
  });

  it('lists matches top to bottom, then left to right', () => {
    const base = tree();
    const moved: TreeState = {
      ...base,
      skills: {
        ...base.skills,
        a: { ...base.skills.a!, position: { x: 300, y: 100 } },
        b: { ...base.skills.b!, position: { x: 100, y: 100 } },
        d: { ...base.skills.d!, position: { x: 0, y: 0 } },
      },
    };
    expect(searchSkills(moved, 'skill')?.matches).toEqual(['d', 'b', 'a']);
  });

  it('finds no matches, fading every skill', () => {
    const result = searchSkills(tree(), 'nothing');
    expect(result?.matches).toEqual([]);
    expect(Object.values(result?.skills ?? {})).toEqual(Array(5).fill('dimmed'));
  });
});
