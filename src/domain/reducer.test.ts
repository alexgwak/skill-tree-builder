import { describe, expect, it } from 'vitest';
import { buildTree } from '../test/treeBuilders';
import { treeActions } from './actions';
import { enforceInvariants, treeReducer } from './reducer';
import { createEmptyTree, type TreeState } from './types';

// a → b → c, with a unlocked.
const tree = buildTree({
  skills: ['a', 'b', 'c'],
  edges: [
    ['a', 'b'],
    ['b', 'c'],
  ],
  unlocked: ['a'],
});

describe('skill/added', () => {
  it('adds a locked skill with the id from the action', () => {
    const action = treeActions.addSkill({
      name: 'Skill A',
      description: 'First skill',
      cost: 3,
      position: { x: 10, y: 20 },
    });
    const next = treeReducer(createEmptyTree(), action);

    expect(Object.values(next.skills)).toEqual([
      {
        id: action.skill.id,
        name: 'Skill A',
        description: 'First skill',
        cost: 3,
        position: { x: 10, y: 20 },
        unlocked: false,
      },
    ]);
  });

  it('adds the given prerequisites, skipping invalid ones', () => {
    const action = treeActions.addSkill({ name: 'Skill D', position: { x: 0, y: 0 } }, [
      'c',
      'missing',
      'c',
    ]);
    const next = treeReducer(tree, action);

    expect(next.prerequisites.filter((edge) => edge.target === action.skill.id)).toEqual([
      { id: `c->${action.skill.id}`, source: 'c', target: action.skill.id },
    ]);
  });

  it('gives every new skill a different id', () => {
    const input = { name: 'Skill', position: { x: 0, y: 0 } };
    let next = createEmptyTree();
    next = treeReducer(next, treeActions.addSkill(input));
    next = treeReducer(next, treeActions.addSkill(input));

    expect(Object.keys(next.skills)).toHaveLength(2);
  });

  it('returns the same result when called twice with the same action', () => {
    // React Strict Mode calls reducers twice; both results must match.
    const action = treeActions.addSkill({ name: 'Skill D', position: { x: 0, y: 0 } });
    expect(treeReducer(tree, action)).toEqual(treeReducer(tree, action));
  });
});

describe('skill/updated', () => {
  it('changes the given fields and keeps the rest', () => {
    const next = treeReducer(tree, treeActions.updateSkill('b', { name: 'Skill B', cost: 2 }));

    expect(next.skills.b).toEqual({ ...tree.skills.b, name: 'Skill B', cost: 2 });
    expect(next.skills.a).toBe(tree.skills.a);
  });

  it('ignores an unknown skill', () => {
    expect(treeReducer(tree, treeActions.updateSkill('missing', { name: 'x' }))).toBe(tree);
  });
});

describe('skill/moved', () => {
  it('moves the skill', () => {
    const next = treeReducer(tree, treeActions.moveSkill('b', { x: 50, y: 60 }));
    expect(next.skills.b?.position).toEqual({ x: 50, y: 60 });
  });

  it('returns the same state when the position does not change', () => {
    const position = { ...tree.skills.b!.position };
    expect(treeReducer(tree, treeActions.moveSkill('b', position))).toBe(tree);
  });

  it('ignores an unknown skill', () => {
    expect(treeReducer(tree, treeActions.moveSkill('missing', { x: 0, y: 0 }))).toBe(tree);
  });
});

describe('skill/deleted', () => {
  it('removes the skill and every edge connected to it', () => {
    const next = treeReducer(tree, treeActions.deleteSkill('b'));

    expect(Object.keys(next.skills)).toEqual(['a', 'c']);
    expect(next.prerequisites).toEqual([]);
  });

  it('ignores an unknown skill', () => {
    expect(treeReducer(tree, treeActions.deleteSkill('missing'))).toBe(tree);
  });
});

describe('tree/replaced', () => {
  it('replaces the whole tree', () => {
    const replacement = createEmptyTree();
    expect(treeReducer(tree, treeActions.replaceTree(replacement))).toBe(replacement);
  });
});

/** Edges of a tree as readable 'source->target' ids. */
const edgeIds = (state: TreeState) => state.prerequisites.map((edge) => edge.id);
const unlockedIds = (state: TreeState) =>
  Object.values(state.skills)
    .filter((skill) => skill.unlocked)
    .map((skill) => skill.id);

describe('prerequisite/added', () => {
  it('adds the edge', () => {
    const next = treeReducer(tree, treeActions.addPrerequisite('a', 'c'));
    expect(edgeIds(next)).toEqual(['a->b', 'b->c', 'a->c']);
  });

  it.each([
    ['a cycle', 'c', 'a'],
    ['a self-loop', 'b', 'b'],
    ['a duplicate', 'a', 'b'],
    ['an unknown skill', 'a', 'missing'],
  ])('rejects %s and returns the same state', (_case, source, target) => {
    expect(treeReducer(tree, treeActions.addPrerequisite(source, target))).toBe(tree);
  });

  it('re-locks an unlocked target and its dependents when the new prerequisite is not unlocked', () => {
    // a → b → c, all unlocked, and d on its own. Adding d → b makes b need d, which is locked.
    const unlockedChain = buildTree({
      skills: ['a', 'b', 'c', 'd'],
      edges: [
        ['a', 'b'],
        ['b', 'c'],
      ],
      unlocked: ['a', 'b', 'c'],
    });
    const next = treeReducer(unlockedChain, treeActions.addPrerequisite('d', 'b'));

    expect(unlockedIds(next)).toEqual(['a']);
  });

  it('keeps the target unlocked when the new prerequisite is already unlocked', () => {
    const allUnlocked = buildTree({
      skills: ['a', 'b'],
      unlocked: ['a', 'b'],
    });
    const next = treeReducer(allUnlocked, treeActions.addPrerequisite('a', 'b'));

    expect(unlockedIds(next)).toEqual(['a', 'b']);
  });
});

describe('prerequisite/removed', () => {
  it('removes the edge', () => {
    const next = treeReducer(tree, treeActions.removePrerequisite('a', 'b'));
    expect(edgeIds(next)).toEqual(['b->c']);
  });

  it('returns the same state when the edge does not exist', () => {
    expect(treeReducer(tree, treeActions.removePrerequisite('c', 'a'))).toBe(tree);
  });
});

describe('prerequisites/set', () => {
  it("replaces all of a skill's prerequisites", () => {
    const next = treeReducer(tree, treeActions.setPrerequisites('c', ['a']));
    expect(edgeIds(next)).toEqual(['a->b', 'a->c']);
  });

  it('removes every prerequisite when given an empty list', () => {
    const next = treeReducer(tree, treeActions.setPrerequisites('b', []));
    expect(edgeIds(next)).toEqual(['b->c']);
  });

  it('skips prerequisites that would be invalid', () => {
    // c would create a cycle (b → c), b is the skill itself, a appears twice.
    const next = treeReducer(
      tree,
      treeActions.setPrerequisites('b', ['c', 'b', 'missing', 'a', 'a']),
    );
    expect(edgeIds(next)).toEqual(['b->c', 'a->b']);
  });

  it('re-locks the skill and its dependents when a new prerequisite is not unlocked', () => {
    // a → b, both unlocked, and c on its own. Making c a prerequisite of a re-locks a and b.
    const twoChains = buildTree({
      skills: ['a', 'b', 'c'],
      edges: [['a', 'b']],
      unlocked: ['a', 'b'],
    });
    const next = treeReducer(twoChains, treeActions.setPrerequisites('a', ['c']));

    expect(unlockedIds(next)).toEqual([]);
  });

  it('ignores an unknown skill', () => {
    expect(treeReducer(tree, treeActions.setPrerequisites('missing', ['a']))).toBe(tree);
  });
});

describe('enforceInvariants', () => {
  it('returns the same state when the core rule holds', () => {
    expect(enforceInvariants(tree)).toBe(tree);
  });

  it('re-locks unlocked skills whose prerequisites are not unlocked, and their dependents', () => {
    // Such a tree can only come from outside the reducer, for example corrupted saved data.
    // a → b → c with b and c unlocked but a locked; d is unrelated.
    const broken = buildTree({
      skills: ['a', 'b', 'c', 'd'],
      edges: [
        ['a', 'b'],
        ['b', 'c'],
      ],
      unlocked: ['b', 'c', 'd'],
    });

    expect(unlockedIds(enforceInvariants(broken))).toEqual(['d']);
  });
});

describe('skill/unlocked', () => {
  it('unlocks an available skill', () => {
    const next = treeReducer(tree, treeActions.unlockSkill('b'));
    expect(unlockedIds(next)).toEqual(['a', 'b']);
  });

  it('does nothing for a locked skill', () => {
    expect(treeReducer(tree, treeActions.unlockSkill('c'))).toBe(tree);
  });

  it('does nothing for a skill that is already unlocked, or unknown', () => {
    expect(treeReducer(tree, treeActions.unlockSkill('a'))).toBe(tree);
    expect(treeReducer(tree, treeActions.unlockSkill('missing'))).toBe(tree);
  });
});

describe('skill/relocked', () => {
  // a → b → c and a → d; all unlocked except d.
  const progress = buildTree({
    skills: ['a', 'b', 'c', 'd'],
    edges: [
      ['a', 'b'],
      ['b', 'c'],
      ['a', 'd'],
    ],
    unlocked: ['a', 'b', 'c'],
  });

  it('re-locks the skill and every unlocked skill that depends on it', () => {
    const next = treeReducer(progress, treeActions.relockSkill('a'));
    expect(unlockedIds(next)).toEqual([]);
  });

  it('leaves skills that do not depend on it alone', () => {
    const next = treeReducer(progress, treeActions.relockSkill('b'));
    expect(unlockedIds(next)).toEqual(['a']);
  });

  it('does nothing for a skill that is not unlocked, or unknown', () => {
    expect(treeReducer(progress, treeActions.relockSkill('d'))).toBe(progress);
    expect(treeReducer(progress, treeActions.relockSkill('missing'))).toBe(progress);
  });
});
