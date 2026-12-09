import { BaseEdge, EdgeToolbar, getBezierPath, type Edge, type EdgeProps } from '@xyflow/react';
import { memo, useContext, useEffect } from 'react';
import type { EdgePreview } from '../../domain/preview';
import type { EdgeEffect } from '../../feedback/effects';
import { KEY_BINDINGS } from '../../keyboard/keyBindings';
import { Icon } from '../Icon/Icon';
import { Tooltip } from '../Tooltip/Tooltip';
import styles from './SkillEdge.module.css';
import { SkillEdgeContext } from './SkillEdgeContext';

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
 * The selected connection is drawn above the skills, which React Flow does with a z-index
 * of a thousand and up. Its button has to be above that again, or the line crosses it.
 */
const ABOVE_SELECTED_EDGE = { zIndex: 2000 };

/**
 * A prerequisite on the canvas: a curve from the prerequisite to the skill that needs it,
 * ending in an arrow. Like the node, it only describes its state (`data-state`,
 * `data-search`, `data-preview`, `data-effect`) and leaves the look to the stylesheet.
 *
 * A pulse or a drawing-in is played on a second copy of the curve laid over the edge, so
 * the edge's own dashes, used by previews, are left alone.
 *
 * In Edit mode a connection can be selected. It then shows a Delete button at its middle,
 * and React Flow lets either of its ends be dragged to another skill.
 */
function SkillEdgeView({
  id,
  source,
  target,
  selected,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
}: EdgeProps<SkillFlowEdge>) {
  const { onDelete, onPreview } = useContext(SkillEdgeContext);
  const [path, middleX, middleY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });
  const effect = data?.effect;

  // The Delete button previews the removal while the pointer or focus is on it. When the
  // button goes away with either still on it (the connection was deleted or deselected),
  // nothing tells the canvas they left, so the preview is taken back here. Otherwise it
  // would show again on a new connection between the same two skills.
  useEffect(() => {
    if (!selected) {
      return;
    }
    return () => {
      onPreview('hover', null);
      onPreview('focus', null);
    };
  }, [selected, onPreview]);

  return (
    <>
      <BaseEdge
        path={path}
        markerEnd={markerEnd}
        className={styles.edge}
        // Wider than the line, so it is easy to click or tap.
        interactionWidth={24}
        data-selected={selected || undefined}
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
      <EdgeToolbar
        edgeId={id}
        x={middleX}
        y={middleY}
        isVisible={selected ?? false}
        style={ABOVE_SELECTED_EDGE}
      >
        {/* React Flow's own class names: a press here isn't the start of a pan or a drag. */}
        <div className={`${styles.toolbar} nopan nodrag`}>
          <Tooltip label="Delete connection" shortcut={KEY_BINDINGS.deleteSkill.display} side="top">
            <button
              type="button"
              className={styles.action}
              aria-label="Delete connection"
              onClick={() => onDelete(source, target)}
              onMouseEnter={() => onPreview('hover', { type: 'disconnect', source, target })}
              onMouseLeave={() => onPreview('hover', null)}
              onFocus={() => onPreview('focus', { type: 'disconnect', source, target })}
              onBlur={() => onPreview('focus', null)}
            >
              <Icon name="trash" />
            </button>
          </Tooltip>
        </div>
      </EdgeToolbar>
    </>
  );
}

export const SkillEdge = memo(SkillEdgeView);
