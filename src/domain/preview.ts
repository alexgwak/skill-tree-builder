import {
  getAncestors,
  getMissingPrerequisites,
  getNewlyAvailable,
  getRelockCascade,
  getStatus,
  validateConnection,
} from './graph';
import type { Prerequisite, SkillId, TreeState } from './types';

/** An action the user is about to take, whose consequences can be shown first. */
export type PreviewIntent =
  /** The skill's main action: unlock it, or re-lock it. */
  | { type: 'activate'; id: SkillId }
  | { type: 'delete'; id: SkillId }
  /** Adding the prerequisite `source → target`, while it is being dragged. */
  | { type: 'connect'; source: SkillId; target: SkillId }
  /** Removing the prerequisite `source → target`. */
  | { type: 'disconnect'; source: SkillId; target: SkillId };

/**
 * How a skill is affected:
 * - `relock`: it would be re-locked.
 * - `remove`: it would be deleted.
 * - `gain`: it would become available.
 * - `needed`: it must be unlocked first (for a locked skill).
 */
export type NodePreview = 'relock' | 'remove' | 'gain' | 'needed';

/** How a prerequisite edge is affected: on a re-lock chain, removed, or on a highlighted path. */
export type EdgePreview = 'relock' | 'remove' | 'highlight';

export interface Preview {
  nodes: Record<SkillId, NodePreview>;
  /** Keyed by prerequisite id. */
  edges: Record<string, EdgePreview>;
}

const EMPTY: Preview = { nodes: {}, edges: {} };

/** A stable key for an intent, to tell when it changes. */
export function intentKey(intent: PreviewIntent): string {
  return intent.type === 'connect' || intent.type === 'disconnect'
    ? `${intent.type}:${intent.source}:${intent.target}`
    : `${intent.type}:${intent.id}`;
}

/** Edges between two skills of the group. */
const within = (edge: Prerequisite, members: Set<SkillId>) =>
  members.has(edge.source) && members.has(edge.target);

/** Marks `ids` with `nodeState`, and the edges `isEdgeInGroup` picks with `edgeState`. */
function group(
  tree: TreeState,
  ids: SkillId[],
  nodeState: NodePreview,
  edgeState: EdgePreview,
  isEdgeInGroup: (edge: Prerequisite, members: Set<SkillId>) => boolean,
): Preview {
  const members = new Set(ids);
  return {
    nodes: Object.fromEntries(ids.map((id) => [id, nodeState])),
    edges: Object.fromEntries(
      tree.prerequisites
        .filter((edge) => isEdgeInGroup(edge, members))
        .map((edge) => [edge.id, edgeState]),
    ),
  };
}

/** The skill and everything after it that would be re-locked. */
function relockPreview(tree: TreeState, id: SkillId): Preview {
  return group(tree, getRelockCascade(tree, id), 'relock', 'relock', within);
}

/**
 * What the intended action would change, for the canvas to show before it happens:
 *
 * - Activating an unlocked skill re-locks it and every unlocked skill after it.
 * - Activating an available skill makes some of the skills after it available.
 * - Activating a locked skill does nothing; the skills it still needs are shown instead.
 * - Deleting a skill removes it and its connections.
 * - Connecting a prerequisite that isn't unlocked to an unlocked skill re-locks that skill
 *   and everything after it.
 *
 * Unknown skills and invalid connections give an empty preview.
 */
export function getPreview(tree: TreeState, intent: PreviewIntent | null): Preview {
  if (!intent) {
    return EMPTY;
  }
  if (intent.type === 'connect') {
    const { source, target } = intent;
    const breaksTarget =
      validateConnection(tree, source, target).ok &&
      tree.skills[target]?.unlocked &&
      !tree.skills[source]?.unlocked;
    return breaksTarget ? relockPreview(tree, target) : EMPTY;
  }
  if (intent.type === 'disconnect') {
    // The connection that would go, and the skill it would free up, if it is all that
    // skill is waiting for.
    const { source, target } = intent;
    const edge = tree.prerequisites.find(
      (candidate) => candidate.source === source && candidate.target === target,
    );
    if (!edge) {
      return EMPTY;
    }
    const missing = getMissingPrerequisites(tree, target);
    const freesTarget = missing.length === 1 && missing[0] === source;
    return {
      nodes: freesTarget ? { [target]: 'gain' } : {},
      edges: { [edge.id]: 'remove' },
    };
  }

  const { id } = intent;
  if (!Object.hasOwn(tree.skills, id)) {
    return EMPTY;
  }
  if (intent.type === 'delete') {
    return group(
      tree,
      [id],
      'remove',
      'remove',
      (edge) => edge.source === id || edge.target === id,
    );
  }

  switch (getStatus(tree, id)) {
    case 'unlocked':
      return relockPreview(tree, id);
    case 'available':
      // Only the edges from the skill to the skills it frees up.
      return group(
        tree,
        getNewlyAvailable(tree, id),
        'gain',
        'highlight',
        (edge, members) => edge.source === id && members.has(edge.target),
      );
    case 'locked': {
      // Every skill above it that isn't unlocked, and the edges leading down to it.
      const needed = getAncestors(tree, id).filter(
        (ancestorId) => !tree.skills[ancestorId]?.unlocked,
      );
      return group(
        tree,
        needed,
        'needed',
        'highlight',
        (edge, members) =>
          members.has(edge.source) && (members.has(edge.target) || edge.target === id),
      );
    }
  }
}
