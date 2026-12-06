import { prerequisiteId } from '../domain/graph';
import { TREE_VERSION, type Skill, type TreeState } from '../domain/types';

interface TreeSpec {
  /** Skill ids. Each skill's name is the same as its id, to keep tests readable. */
  skills: string[];
  /** Prerequisite edges as `[source, target]` pairs. */
  edges?: [string, string][];
  /** Ids of skills that are unlocked. */
  unlocked?: string[];
}

/**
 * Builds a tree for tests. The result is deeply frozen, so any code that mutates
 * state instead of returning a new copy throws in tests.
 */
export function buildTree({ skills, edges = [], unlocked = [] }: TreeSpec): TreeState {
  const tree: TreeState = {
    version: TREE_VERSION,
    skills: Object.fromEntries(
      skills.map((id, index): [string, Skill] => [
        id,
        { id, name: id, position: { x: index * 200, y: 0 }, unlocked: unlocked.includes(id) },
      ]),
    ),
    prerequisites: edges.map(([source, target]) => ({
      id: prerequisiteId(source, target),
      source,
      target,
    })),
  };
  return deepFreeze(tree);
}

export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }
  return value;
}
