import { BaseEdge, getBezierPath, type Edge, type EdgeProps } from '@xyflow/react';
import { memo } from 'react';
import styles from './SkillEdge.module.css';

/** `unlocked`: the prerequisite (the edge's source) is unlocked. */
export type SkillEdgeState = 'default' | 'unlocked';

export type SkillEdgeData = {
  state: SkillEdgeState;
};

export type SkillFlowEdge = Edge<SkillEdgeData, 'skill'>;

/**
 * A prerequisite on the canvas: a curve from the prerequisite to the skill that needs it,
 * ending in an arrow. Like the node, it only describes its state (`data-state`) and leaves
 * the look to the stylesheet.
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
  return (
    <BaseEdge
      path={path}
      markerEnd={markerEnd}
      className={styles.edge}
      data-state={data?.state ?? 'default'}
    />
  );
}

export const SkillEdge = memo(SkillEdgeView);
