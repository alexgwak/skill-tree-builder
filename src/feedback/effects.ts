import { getDependentIds, prerequisiteId } from '../domain/graph';
import type { SkillId, TreeState } from '../domain/types';
import type { FeedbackEvent } from './events';

/**
 * A short animation on a skill, after something happened to it:
 * - `unlocked`: it fills and its check mark pops in.
 * - `available`: it lights up, just after a pulse reaches it.
 * - `relocked`: its color drains away, after the skills before it.
 * - `created`: it pops in.
 * - `rejected`: it jolts as if hit, because what was asked of it was refused.
 */
export type NodeEffect = 'unlocked' | 'available' | 'relocked' | 'created' | 'rejected';

/**
 * A short animation on a prerequisite edge:
 * - `pulse`: a pulse travels along it, away from a skill that was just unlocked.
 * - `drawn`: it draws itself in, from prerequisite to skill.
 * - `rejected`: it shows in the danger color, as part of a loop or a repeat.
 */
export type EdgeEffect = 'pulse' | 'drawn' | 'rejected';

export interface Effects {
  /** `order` staggers effects along a chain: 0 starts first. */
  nodes: Record<SkillId, { effect: NodeEffect; order: number }>;
  /** Keyed by prerequisite id. */
  edges: Record<string, EdgeEffect>;
}

export const NO_EFFECTS: Effects = { nodes: {}, edges: {} };

/**
 * How long an effect stays on its element. Long enough for every animation to finish,
 * and for a refused connection's loop to be seen.
 */
export const EFFECT_DURATION_MS = 1500;

/** The delay between one skill's effect and the next one's along a chain. */
export const EFFECT_STAGGER_MS = 80;

const nodes = (ids: SkillId[], effect: NodeEffect): Effects['nodes'] =>
  Object.fromEntries(ids.map((id, order) => [id, { effect, order }]));

/** The edges of a path of skills, in order. */
const pathEdges = (path: SkillId[]): string[] =>
  path.slice(1).map((target, index) => prerequisiteId(path[index] ?? '', target));

/**
 * The animations an event plays. `tree` is the tree after the event. Every animation has
 * a matching announcement, so nothing is shown by motion alone; see `describeEvent`.
 */
export function effectsOf(tree: TreeState, event: FeedbackEvent): Effects {
  switch (event.type) {
    case 'skill/created':
      return { nodes: nodes([event.id], 'created'), edges: {} };
    case 'skill/unlocked':
      return {
        nodes: {
          ...nodes(event.available, 'available'),
          [event.id]: { effect: 'unlocked', order: 0 },
        },
        edges: Object.fromEntries(
          getDependentIds(tree, event.id).map((id) => [
            prerequisiteId(event.id, id),
            'pulse' as const,
          ]),
        ),
      };
    case 'skill/relocked':
      return { nodes: nodes(event.ids, 'relocked'), edges: {} };
    case 'skill/edited':
      return { nodes: event.relock ? nodes(event.relock.relocked, 'relocked') : {}, edges: {} };
    case 'prerequisite/added':
      return {
        nodes: event.relock ? nodes(event.relock.relocked, 'relocked') : {},
        edges: { [prerequisiteId(event.source, event.target)]: 'drawn' },
      };
    case 'unlock/rejected':
      return { nodes: nodes([event.id], 'rejected'), edges: {} };
    case 'connection/rejected': {
      // The loop the connection would have closed, or the connection that already exists.
      const edges =
        event.reason === 'cycle'
          ? pathEdges(event.path)
          : [prerequisiteId(event.source, event.target)];
      return {
        nodes: {
          [event.source]: { effect: 'rejected', order: 0 },
          [event.target]: { effect: 'rejected', order: 0 },
        },
        edges: Object.fromEntries(edges.map((id) => [id, 'rejected' as const])),
      };
    }
    case 'prerequisite/removed':
      return { nodes: event.available ? nodes([event.target], 'available') : {}, edges: {} };
    case 'skill/deleted':
    case 'search/matched':
    case 'tree/load-failed':
    case 'tree/repaired':
    case 'tree/save-failed':
      return NO_EFFECTS;
  }
}
