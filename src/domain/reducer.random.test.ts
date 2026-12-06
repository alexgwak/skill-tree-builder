import { describe, expect, it } from 'vitest';
import { deepFreeze } from '../test/treeBuilders';
import { treeActions, type TreeAction } from './actions';
import { findPath } from './graph';
import { treeReducer } from './reducer';
import { createEmptyTree, type TreeState } from './types';

/**
 * Small seeded random number generator (mulberry32), so a failing sequence can be
 * reproduced exactly by re-running the same seed.
 */
function createRandom(seed: number) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)] as T;
  return { next, pick };
}

const IDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

/**
 * How often each action is picked. Weighted towards building and unlocking, so trees grow
 * deep enough for long unlocked chains and real re-lock cascades to happen.
 */
const ACTION_WEIGHTS = [
  ...Array<string>(3).fill('add'),
  ...Array<string>(4).fill('connect'),
  ...Array<string>(6).fill('unlock'),
  'delete',
  'disconnect',
  'set',
  'relock',
];

/** A random action, often aimed at skills that don't exist, to cover the edge cases too. */
function randomAction(random: ReturnType<typeof createRandom>): TreeAction {
  const id = random.pick(IDS);
  const other = random.pick(IDS);
  const position = { x: 0, y: 0 };
  switch (random.pick(ACTION_WEIGHTS)) {
    case 'add':
      // A fixed id, so later actions can refer to the skill.
      return {
        ...treeActions.addSkill(
          { name: id, position },
          IDS.filter(() => random.next() < 0.2),
        ),
        skill: { id, name: id, position },
      };
    case 'delete':
      return treeActions.deleteSkill(id);
    case 'connect':
      return treeActions.addPrerequisite(id, other);
    case 'disconnect':
      return treeActions.removePrerequisite(id, other);
    case 'set':
      return treeActions.setPrerequisites(
        id,
        IDS.filter(() => random.next() < 0.3),
      );
    case 'unlock':
      return treeActions.unlockSkill(id);
    default:
      return treeActions.relockSkill(id);
  }
}

/** Every rule a tree must satisfy after any action. */
function expectValidTree(tree: TreeState, step: string) {
  const edgeKeys = new Set<string>();
  for (const edge of tree.prerequisites) {
    const source = tree.skills[edge.source];
    const target = tree.skills[edge.target];
    // Edges only connect skills that exist.
    expect(source, `${step}: edge ${edge.id} has an unknown source`).toBeDefined();
    expect(target, `${step}: edge ${edge.id} has an unknown target`).toBeDefined();
    // No self-loops or duplicates.
    expect(edge.source, `${step}: self-loop ${edge.id}`).not.toBe(edge.target);
    expect(edgeKeys.has(edge.id), `${step}: duplicate edge ${edge.id}`).toBe(false);
    edgeKeys.add(edge.id);
    // No cycles: the target never leads back to the source.
    expect(findPath(tree, edge.target, edge.source), `${step}: cycle via ${edge.id}`).toBeNull();
    // The core rule: an unlocked skill has all of its prerequisites unlocked.
    if (target?.unlocked) {
      expect(
        source?.unlocked,
        `${step}: ${edge.target} is unlocked but ${edge.source} is not`,
      ).toBe(true);
    }
  }
}

describe('tree rules under random actions', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('hold after every action (seed %i)', (seed) => {
    const random = createRandom(seed);
    let tree = createEmptyTree();
    for (let step = 0; step < 1000; step++) {
      const action = randomAction(random);
      // Frozen, so the test also fails if the reducer ever mutates its input.
      tree = treeReducer(deepFreeze(tree), action);
      expectValidTree(tree, `seed ${seed}, step ${step}, ${action.type}`);
    }
  });
});
