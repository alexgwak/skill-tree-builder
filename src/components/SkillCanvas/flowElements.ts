import { MarkerType } from '@xyflow/react';
import type { EdgePreview, Preview } from '../../domain/preview';
import type { SkillId, SkillStatus, TreeState } from '../../domain/types';
import { EFFECT_STAGGER_MS } from '../../feedback/effects';
import type { ActiveEffects } from '../../feedback/FeedbackContext';
import type { SkillEdgeState, SkillFlowEdge } from '../SkillEdge/SkillEdge';
import type { SkillFlowNode } from '../SkillNode/SkillNode';
import { STATUS_LABELS } from '../statusDisplay';

/** A node's size as React Flow measured it. */
export interface NodeSize {
  width: number;
  height: number;
}

/** View state that React Flow needs but the tree doesn't store. */
export interface ViewState {
  statuses: Record<SkillId, SkillStatus>;
  /**
   * Measured node sizes. React Flow measures a node again whenever it receives one without
   * a size, and the nodes here are rebuilt from the tree on every change, so the sizes are
   * kept separately and put back on each node.
   */
  sizes: Record<SkillId, NodeSize>;
  selectedId: SkillId | null;
  /** What the action the user is about to take would change. */
  preview: Preview;
  /** Ids of the elements that describe a skill to screen readers. */
  describedBy: (id: SkillId) => string;
  /** Animations playing after something happened. */
  effects: ActiveEffects;
}

/** The tree's skills as React Flow nodes. React Flow only renders them; the tree owns them. */
export function toFlowNodes(
  tree: TreeState,
  { statuses, sizes, selectedId, preview, describedBy, effects }: ViewState,
): SkillFlowNode[] {
  return Object.values(tree.skills).map((skill) => {
    const status = statuses[skill.id] ?? 'locked';
    const effect = effects.nodes[skill.id];
    return {
      id: skill.id,
      type: 'skill',
      position: skill.position,
      data: {
        name: skill.name,
        status,
        preview: preview.nodes[skill.id],
        effect: effect && {
          name: effect.effect,
          delayMs: effect.order * EFFECT_STAGGER_MS,
          key: effect.key,
        },
      },
      ariaLabel: `${skill.name}, ${STATUS_LABELS[status]}`,
      // Replaces React Flow's own description, which talks about selecting nodes.
      domAttributes: {
        'aria-roledescription': 'skill',
        'aria-describedby': describedBy(skill.id),
      },
      measured: sizes[skill.id],
      selected: skill.id === selectedId,
    };
  });
}

/** The arrowhead color for each way an edge can look. */
export type ArrowColors = Record<SkillEdgeState | EdgePreview, string>;

/**
 * The tree's prerequisites as React Flow edges, pointing from prerequisite to dependent.
 *
 * Arrowheads are drawn by React Flow outside the edge, so they can't follow the edge's
 * stylesheet; `arrowColors` gives them the matching color. A preview wins over the state.
 * `effects` are the animations playing on edges.
 */
export function toFlowEdges(
  tree: TreeState,
  arrowColors: ArrowColors,
  preview: Preview,
  effects: ActiveEffects,
): SkillFlowEdge[] {
  return tree.prerequisites.map((prerequisite) => {
    const state: SkillEdgeState = tree.skills[prerequisite.source]?.unlocked
      ? 'unlocked'
      : 'default';
    const edgePreview = preview.edges[prerequisite.id];
    return {
      id: prerequisite.id,
      type: 'skill',
      source: prerequisite.source,
      target: prerequisite.target,
      data: { state, preview: edgePreview, effect: effects.edges[prerequisite.id] },
      markerEnd: { type: MarkerType.ArrowClosed, color: arrowColors[edgePreview ?? state] },
      // Edges are edited through the skills they connect, not selected on the canvas.
      selectable: false,
      focusable: false,
    };
  });
}
