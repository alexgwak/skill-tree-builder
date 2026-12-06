import { describe, expect, it } from 'vitest';
import { buildTree } from '../test/treeBuilders';
import { treeActions } from './actions';
import { treeReducer } from './reducer';
import { createEmptyTree } from './types';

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
