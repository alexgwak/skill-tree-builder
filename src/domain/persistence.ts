import { prerequisiteId, validateConnection } from './graph';
import { enforceInvariants } from './reducer';
import { TREE_VERSION, type Position, type Skill, type TreeState } from './types';

/** Where the tree is saved in localStorage. */
export const TREE_KEY = 'skill-tree-builder:tree';

/** What loading found. */
export type LoadResult =
  /** Nothing saved yet, such as on a first visit. */
  | { status: 'empty' }
  /** Saved data that can't be used: unreadable, the wrong shape, or an unknown version. */
  | { status: 'invalid' }
  /** A usable tree. `repaired` is true if anything had to be fixed to make it valid. */
  | { status: 'loaded'; tree: TreeState; repaired: boolean };

/** Reads the saved tree. Never throws: blocked storage counts as invalid data. */
export function loadTree(): LoadResult {
  let raw: string | null;
  let data: unknown;
  try {
    raw = localStorage.getItem(TREE_KEY);
    if (raw === null) {
      return { status: 'empty' };
    }
    data = JSON.parse(raw);
  } catch {
    return { status: 'invalid' };
  }
  const parsed = parseTree(data);
  return parsed ? { status: 'loaded', ...parsed } : { status: 'invalid' };
}

/** Saves the tree. Returns false if storage is full or blocked, so the caller can report it. */
export function saveTree(tree: TreeState): boolean {
  try {
    localStorage.setItem(TREE_KEY, JSON.stringify(tree));
    return true;
  } catch {
    return false;
  }
}

/**
 * Turns saved data back into a tree that obeys every rule.
 *
 * Data with the wrong shape or an unknown version is rejected (`null`): guessing what it
 * meant could silently lose or invent progress. Problems that leave the rest of the tree
 * intact are repaired instead, so one bad edge doesn't cost the user their whole tree:
 *
 * - edges to missing skills, self-loops, duplicates and edges that close a cycle are dropped
 * - unlocked skills whose prerequisites aren't all unlocked are re-locked
 *
 * Only known fields are copied, so unexpected extra data never reaches the app.
 */
export function parseTree(data: unknown): { tree: TreeState; repaired: boolean } | null {
  // Future versions migrate older data to the current shape here, one version at a time.
  if (!isRecord(data) || data.version !== TREE_VERSION) {
    return null;
  }
  const { skills: rawSkills, prerequisites: rawPrerequisites } = data;
  if (!isRecord(rawSkills) || !Array.isArray(rawPrerequisites)) {
    return null;
  }

  const skills: Record<string, Skill> = {};
  for (const [key, value] of Object.entries(rawSkills)) {
    const skill = parseSkill(value);
    if (!skill || skill.id !== key) {
      return null;
    }
    skills[key] = skill;
  }

  let tree: TreeState = { version: TREE_VERSION, skills, prerequisites: [] };
  let repaired = false;
  for (const value of rawPrerequisites as unknown[]) {
    if (!isRecord(value) || typeof value.source !== 'string' || typeof value.target !== 'string') {
      return null;
    }
    const { source, target } = value;
    if (validateConnection(tree, source, target).ok) {
      const edge = { id: prerequisiteId(source, target), source, target };
      tree = { ...tree, prerequisites: [...tree.prerequisites, edge] };
    } else {
      repaired = true;
    }
  }

  const enforced = enforceInvariants(tree);
  return { tree: enforced, repaired: repaired || enforced !== tree };
}

function parseSkill(value: unknown): Skill | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.name !== 'string' ||
    typeof value.unlocked !== 'boolean' ||
    !isPosition(value.position) ||
    !(value.description === undefined || typeof value.description === 'string') ||
    !(value.cost === undefined || isFiniteNumber(value.cost))
  ) {
    return null;
  }
  const skill: Skill = {
    id: value.id,
    name: value.name,
    position: { x: value.position.x, y: value.position.y },
    unlocked: value.unlocked,
  };
  if (value.description !== undefined) {
    skill.description = value.description;
  }
  if (value.cost !== undefined) {
    skill.cost = value.cost;
  }
  return skill;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isPosition(value: unknown): value is Position {
  return isRecord(value) && isFiniteNumber(value.x) && isFiniteNumber(value.y);
}
