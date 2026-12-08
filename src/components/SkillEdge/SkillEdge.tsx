import { BaseEdge, getBezierPath, type Edge, type EdgeProps } from '@xyflow/react';
import { memo } from 'react';
import type { EdgePreview } from '../../domain/preview';
import type { EdgeEffect } from '../../feedback/effects';
import styles from './SkillEdge.module.css';

/** `unlocked`: the prerequisite (the edge's source) is unlocked. */
export type SkillEdgeState = 'default' | 'unlocked';

/** While searching: on a match's path, or faded out. */
export type EdgeSearchState = 'highlight' | 'dimmed';

export type SkillEdgeData = {
  state: SkillEdgeState;
  /** Set while the edge is part of a consequence preview. */
  preview?: EdgePreview | undefined;
  /** Set while there is a search. */
  search?: EdgeSearchState | undefined;
  /** An animation playing on the edge; a new `key` starts it over. */
  effect?: { effect: EdgeEffect; key: number } | undefined;
};

export type SkillFlowEdge = Edge<SkillEdgeData, 'skill'>;

/**
 * A prerequisite on the canvas: a curve from the prerequisite to the skill that needs it,
 * ending in an arrow. Like the node, it only describes its state (`data-state`,
 * `data-search`, `data-preview`, `data-effect`) and leaves the look to the stylesheet.
 *
 * A pulse or a drawing-in is played on a second copy of the curve laid over the edge, so
 * the edge's own dashes, used by previews, are left alone.
 */
function SkillEdgeView({
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
}: EdgeProps<SkillFlowEdge>) {
  const [path] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });
  const effect = data?.effect;
  return (
    <>
      <BaseEdge
        path={path}
        markerEnd={markerEnd}
        className={styles.edge}
        data-state={data?.state ?? 'default'}
        data-search={data?.search}
        data-preview={data?.preview}
        data-effect={effect?.effect}
      />
      {(effect?.effect === 'pulse' || effect?.effect === 'drawn') && (
        // pathLength lets the stylesheet measure along the curve in percent.
        <path
          key={effect.key}
          d={path}
          pathLength={100}
          className={styles.overlay}
          data-state={data?.state ?? 'default'}
          data-effect={effect.effect}
        />
      )}
    </>
  );
}

export const SkillEdge = memo(SkillEdgeView);
