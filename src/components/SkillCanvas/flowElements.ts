import { MarkerType } from '@xyflow/react';
import type { SkillId, SkillStatus, TreeState } from '../../domain/types';
import type { SkillEdgeState, SkillFlowEdge } from '../SkillEdge/SkillEdge';
import type { SkillFlowNode } from '../SkillNode/SkillNode';
import { STATUS_LABELS } from '../statusLabels';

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
  selectedIds: ReadonlySet<SkillId>;
}

/** The tree's skills as React Flow nodes. React Flow only renders them; the tree owns them. */
export function toFlowNodes(
  tree: TreeState,
  { statuses, sizes, selectedIds }: ViewState,
): SkillFlowNode[] {
  return Object.values(tree.skills).map((skill) => {
    const status = statuses[skill.id] ?? 'locked';
    return {
      id: skill.id,
      type: 'skill',
      position: skill.position,
      data: { name: skill.name, status },
      ariaLabel: `${skill.name}, ${STATUS_LABELS[status]}`,
      measured: sizes[skill.id],
      selected: selectedIds.has(skill.id),
    };
  });
}

/**
 * The tree's prerequisites as React Flow edges, pointing from prerequisite to dependent.
 *
 * Arrowheads are drawn by React Flow outside the edge, so they can't follow the edge's
 * stylesheet; `arrowColors` gives them the matching color for each edge state.
 */
export function toFlowEdges(
  tree: TreeState,
  arrowColors: Record<SkillEdgeState, string>,
): SkillFlowEdge[] {
  return tree.prerequisites.map((prerequisite) => {
    const state: SkillEdgeState = tree.skills[prerequisite.source]?.unlocked
      ? 'unlocked'
      : 'default';
    return {
      id: prerequisite.id,
      type: 'skill',
      source: prerequisite.source,
      target: prerequisite.target,
      data: { state },
      markerEnd: { type: MarkerType.ArrowClosed, color: arrowColors[state] },
      // Edges are edited through the skills they connect, not selected on the canvas.
      selectable: false,
      focusable: false,
    };
  });
}
