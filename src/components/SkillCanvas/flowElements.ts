import { MarkerType } from '@xyflow/react';
import { getMissingPrerequisites } from '../../domain/graph';
import type { EdgePreview, Preview } from '../../domain/preview';
import { inReadingOrder } from '../../domain/readingOrder';
import type { SearchResult } from '../../domain/search';
import type { SkillId, SkillStatus, TreeState } from '../../domain/types';
import { EFFECT_STAGGER_MS } from '../../feedback/effects';
import type { ActiveEffects } from '../../feedback/FeedbackContext';
import type { EdgeSearchState, SkillEdgeState, SkillFlowEdge } from '../SkillEdge/SkillEdge';
import { formatSkillNames } from '../formatList';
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
  /** The search's result, or `null` when there is no search. */
  search: SearchResult | null;
  /** Hide the skills the search fades out. */
  showMatchesOnly: boolean;
}

/**
 * The tree's skills as React Flow nodes. React Flow only renders them; the tree owns them.
 *
 * They come in the order they read on the canvas, row by row, because React Flow puts
 * nodes in the page in the order it gets them, and that is the order Tab moves through
 * them in.
 */
export function toFlowNodes(
  tree: TreeState,
  {
    statuses,
    sizes,
    selectedId,
    preview,
    describedBy,
    effects,
    search,
    showMatchesOnly,
  }: ViewState,
): SkillFlowNode[] {
  return inReadingOrder(Object.values(tree.skills)).map((skill) => {
    const status = statuses[skill.id] ?? 'locked';
    const effect = effects.nodes[skill.id];
    return {
      id: skill.id,
      type: 'skill',
      position: skill.position,
      data: {
        name: skill.name,
        status,
        description: skill.description,
        cost: skill.cost,
        requirement:
          status === 'locked'
            ? `Unlock ${formatSkillNames(tree, getMissingPrerequisites(tree, skill.id))} first.`
            : undefined,
        preview: preview.nodes[skill.id],
        search: search?.skills[skill.id],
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
      hidden: showMatchesOnly && search?.skills[skill.id] === 'dimmed',
    };
  });
}

/** The arrowhead color for each way an edge can look. */
export type ArrowColors = Record<SkillEdgeState | EdgePreview | EdgeSearchState, string>;

/** How a search shows an edge: on a match's path, or faded out with everything else. */
function edgeSearchState(search: SearchResult | null, id: string): EdgeSearchState | undefined {
  if (!search) {
    return undefined;
  }
  return search.edges.has(id) ? 'highlight' : 'dimmed';
}

/** View state the edges need. */
export interface EdgeViewState {
  /**
   * Arrowheads are drawn by React Flow outside the edge, so they can't follow the edge's
   * stylesheet; these give them the matching color.
   */
  arrowColors: ArrowColors;
  preview: Preview;
  effects: ActiveEffects;
  search: SearchResult | null;
  /** Hide the edges the search fades out. */
  showMatchesOnly: boolean;
  /** Connections can be selected and changed: Edit mode. */
  editable?: boolean;
  selectedEdgeId?: string | null;
}

/**
 * The tree's prerequisites as React Flow edges, pointing from prerequisite to dependent.
 * For the arrowhead's color, a preview wins over the search, and the search over the
 * edge's own state.
 */
export function toFlowEdges(
  tree: TreeState,
  {
    arrowColors,
    preview,
    effects,
    search,
    showMatchesOnly,
    editable = false,
    selectedEdgeId = null,
  }: EdgeViewState,
): SkillFlowEdge[] {
  return tree.prerequisites.map((prerequisite) => {
    const state: SkillEdgeState = tree.skills[prerequisite.source]?.unlocked
      ? 'unlocked'
      : 'default';
    const edgePreview = preview.edges[prerequisite.id];
    const edgeSearch = edgeSearchState(search, prerequisite.id);
    return {
      id: prerequisite.id,
      type: 'skill',
      source: prerequisite.source,
      target: prerequisite.target,
      data: {
        state,
        preview: edgePreview,
        search: edgeSearch,
        effect: effects.edges[prerequisite.id],
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: arrowColors[edgePreview ?? edgeSearch ?? state],
      },
      hidden: showMatchesOnly && edgeSearch === 'dimmed',
      // In Edit mode a connection can be selected, to delete it or to drag one of its ends
      // to another skill. Only the selected one has ends to drag: otherwise they would be
      // in the way of the handles that start a new connection.
      selectable: editable,
      selected: prerequisite.id === selectedEdgeId,
      reconnectable: editable && prerequisite.id === selectedEdgeId,
      // Not in the Tab order, where every connection would come before every skill. The
      // skill form edits prerequisites with the keyboard.
      focusable: false,
    };
  });
}
