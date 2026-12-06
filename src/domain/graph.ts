import type { Prerequisite, SkillId, TreeState } from './types';

/**
 * Id of the edge from `source` to `target`. Duplicate edges are not allowed,
 * so the pair of endpoints is unique and the id can be derived from it.
 */
export function prerequisiteId(source: SkillId, target: SkillId): string {
  return `${source}->${target}`;
}

type Adjacency = Map<SkillId, SkillId[]>;

/**
 * Indexes edges by skill. `outgoing` maps a skill to the skills that depend on it;
 * `incoming` maps a skill to its prerequisites.
 */
function buildAdjacency(
  prerequisites: readonly Prerequisite[],
  direction: 'outgoing' | 'incoming',
): Adjacency {
  const adjacency: Adjacency = new Map();
  for (const { source, target } of prerequisites) {
    const [from, to] = direction === 'outgoing' ? [source, target] : [target, source];
    const neighbors = adjacency.get(from);
    if (neighbors) {
      neighbors.push(to);
    } else {
      adjacency.set(from, [to]);
    }
  }
  return adjacency;
}

/**
 * Breadth-first walk from `start`, returning every reachable skill except `start`,
 * nearest first. The order matters to the UI: cascades animate outward in this order.
 */
function walk(adjacency: Adjacency, start: SkillId): SkillId[] {
  const visited = new Set<SkillId>([start]);
  const queue: SkillId[] = [start];
  // for...of over an array also visits items pushed during the loop, so this is a queue.
  for (const current of queue) {
    for (const next of adjacency.get(current) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return queue.slice(1);
}

/** Direct prerequisites of a skill. */
export function getPrerequisiteIds(tree: TreeState, id: SkillId): SkillId[] {
  return tree.prerequisites.filter((edge) => edge.target === id).map((edge) => edge.source);
}

/** Skills that list this skill as a direct prerequisite. */
export function getDependentIds(tree: TreeState, id: SkillId): SkillId[] {
  return tree.prerequisites.filter((edge) => edge.source === id).map((edge) => edge.target);
}

/** Every skill this skill depends on, directly or indirectly, nearest first. */
export function getAncestors(tree: TreeState, id: SkillId): SkillId[] {
  return walk(buildAdjacency(tree.prerequisites, 'incoming'), id);
}

/** Every skill that depends on this skill, directly or indirectly, nearest first. */
export function getDescendants(tree: TreeState, id: SkillId): SkillId[] {
  return walk(buildAdjacency(tree.prerequisites, 'outgoing'), id);
}

/**
 * Shortest path from `from` to `to` following prerequisite edges, including both ends,
 * or `null` if `to` can't be reached.
 */
export function findPath(tree: TreeState, from: SkillId, to: SkillId): SkillId[] | null {
  if (from === to) {
    return [from];
  }
  const outgoing = buildAdjacency(tree.prerequisites, 'outgoing');
  // Remembers how each skill was first reached, so the path can be rebuilt backwards.
  const previous = new Map<SkillId, SkillId>();
  const queue: SkillId[] = [from];
  for (const current of queue) {
    for (const next of outgoing.get(current) ?? []) {
      if (next === from || previous.has(next)) {
        continue;
      }
      previous.set(next, current);
      if (next === to) {
        const path: SkillId[] = [to];
        for (
          let step: SkillId | undefined = current;
          step !== undefined;
          step = previous.get(step)
        ) {
          path.unshift(step);
        }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

export type ConnectionCheck =
  | { ok: true }
  | { ok: false; reason: 'missing-skill' | 'self' | 'duplicate' }
  | { ok: false; reason: 'cycle'; path: SkillId[] };

/**
 * Checks whether the edge `source → target` may be added.
 *
 * A new edge closes a cycle exactly when `source` can already be reached from `target`:
 * the existing path `target → … → source` plus the new edge leads back to `target`.
 * For a cycle, `path` is that existing path, so the UI can show and name the loop
 * ("Can't connect: D already depends on A").
 */
export function validateConnection(
  tree: TreeState,
  source: SkillId,
  target: SkillId,
): ConnectionCheck {
  // Object.hasOwn, not `in`: ids come from user data and must not match prototype keys.
  if (!Object.hasOwn(tree.skills, source) || !Object.hasOwn(tree.skills, target)) {
    return { ok: false, reason: 'missing-skill' };
  }
  if (source === target) {
    return { ok: false, reason: 'self' };
  }
  if (tree.prerequisites.some((edge) => edge.source === source && edge.target === target)) {
    return { ok: false, reason: 'duplicate' };
  }
  const path = findPath(tree, target, source);
  if (path) {
    return { ok: false, reason: 'cycle', path };
  }
  return { ok: true };
}
