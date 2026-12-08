import type { Prerequisite, SkillId, SkillStatus, TreeState } from './types';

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

/** Direct prerequisites of a skill that are not unlocked yet. */
export function getMissingPrerequisites(tree: TreeState, id: SkillId): SkillId[] {
  return getPrerequisiteIds(tree, id).filter((sourceId) => !tree.skills[sourceId]?.unlocked);
}

/**
 * Derives a skill's status. Only direct prerequisites need checking: the core rule
 * (an unlocked skill always has all its prerequisites unlocked) guarantees that if every
 * direct prerequisite is unlocked, so is everything further up the tree.
 */
export function getStatus(tree: TreeState, id: SkillId): SkillStatus {
  const skill = tree.skills[id];
  if (!skill) {
    throw new Error(`Unknown skill: ${id}`);
  }
  if (skill.unlocked) {
    return 'unlocked';
  }
  return getMissingPrerequisites(tree, id).length === 0 ? 'available' : 'locked';
}

/** Status of every skill, computed in one pass over the edges. */
export function getStatuses(tree: TreeState): Record<SkillId, SkillStatus> {
  const incoming = buildAdjacency(tree.prerequisites, 'incoming');
  const statuses: Record<SkillId, SkillStatus> = {};
  for (const skill of Object.values(tree.skills)) {
    const prerequisitesMet = (incoming.get(skill.id) ?? []).every(
      (sourceId) => tree.skills[sourceId]?.unlocked,
    );
    statuses[skill.id] = skill.unlocked ? 'unlocked' : prerequisitesMet ? 'available' : 'locked';
  }
  return statuses;
}

/**
 * Skills that re-locking `id` would re-lock: the skill itself, then every unlocked skill
 * that depends on it, nearest first. Empty if the skill is not unlocked.
 *
 * Locked descendants can be skipped safely: by the core rule, nothing below a locked
 * skill can be unlocked.
 */
export function getRelockCascade(tree: TreeState, id: SkillId): SkillId[] {
  if (!tree.skills[id]?.unlocked) {
    return [];
  }
  const unlockedDescendants = getDescendants(tree, id).filter(
    (descendantId) => tree.skills[descendantId]?.unlocked,
  );
  return [id, ...unlockedDescendants];
}

/**
 * Skills that unlocking `id` would make available: its dependents whose other
 * prerequisites are all unlocked already. Empty if the skill is not available.
 */
export function getNewlyAvailable(tree: TreeState, id: SkillId): SkillId[] {
  if (!Object.hasOwn(tree.skills, id) || getStatus(tree, id) !== 'available') {
    return [];
  }
  return getDependentIds(tree, id).filter((dependentId) =>
    getMissingPrerequisites(tree, dependentId).every((missingId) => missingId === id),
  );
}

/** A skill whose status differs between two trees. `null` means it doesn't exist there. */
export interface StatusChange {
  id: SkillId;
  from: SkillStatus | null;
  to: SkillStatus | null;
}

/**
 * Lists every skill whose status differs between `before` and `after`, including skills
 * that were added (`from: null`) or removed (`to: null`).
 *
 * This is the single source for feedback: animations, announcements and sounds react to
 * these changes. Running an action on a copy of the tree and diffing the result also gives
 * an exact preview of what the action would change.
 */
export function diffStatuses(before: TreeState, after: TreeState): StatusChange[] {
  const fromStatuses = getStatuses(before);
  const toStatuses = getStatuses(after);
  const ids = new Set([...Object.keys(fromStatuses), ...Object.keys(toStatuses)]);
  const changes: StatusChange[] = [];
  for (const id of ids) {
    const from = fromStatuses[id] ?? null;
    const to = toStatuses[id] ?? null;
    if (from !== to) {
      changes.push({ id, from, to });
    }
  }
  return changes;
}
