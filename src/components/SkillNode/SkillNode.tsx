import {
  Handle,
  NodeToolbar,
  Position,
  useUpdateNodeInternals,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import {
  memo,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  type AnimationEvent,
  type CSSProperties,
} from 'react';
import type { NodePreview } from '../../domain/preview';
import type { SearchState } from '../../domain/search';
import type { SkillStatus } from '../../domain/types';
import type { NodeEffect } from '../../feedback/effects';
import { KEY_BINDINGS } from '../../keyboard/keyBindings';
import { Icon } from '../Icon/Icon';
import { Tooltip } from '../Tooltip/Tooltip';
import { SkillNodeContext } from './SkillNodeContext';
import { formatCost } from '../formatCost';
import { PREVIEW_ICONS, STATUS_ICONS } from '../statusDisplay';
import styles from './SkillNode.module.css';

export type SkillNodeData = {
  name: string;
  description?: string | undefined;
  cost?: number | undefined;
  status: SkillStatus;
  /** How the action the user is about to take would affect this skill, if at all. */
  preview?: NodePreview | undefined;
  /** How the skill relates to the search, while there is one. */
  search?: SearchState | undefined;
  /**
   * An animation playing after something happened to the skill. `delayMs` staggers it
   * along a chain; a new `key` starts it over, even if it is the same animation.
   */
  effect?: { name: NodeEffect; delayMs: number; key: number } | undefined;
};

export type SkillFlowNode = Node<SkillNodeData, 'skill'>;

/**
 * A skill on the canvas, with everything there is to know about it: its name, its
 * description, and its cost in a line at the bottom. Nothing is kept for a hover, which a touch screen doesn't have. Every
 * skill is the same size, so text that doesn't fit is cut short; the skill form limits
 * both to lengths that usually fit.
 *
 * Its status is never shown by color alone: there is an icon, and the border is dashed
 * while locked. Screen readers hear the status in the skill's name. A preview adds an
 * outline and a badge with its own icon. A search outlines matches and fades out skills
 * off their paths.
 *
 * In Edit mode the selected skill has Edit and Delete buttons beside it.
 *
 * The node only describes its state through data attributes (`data-status`,
 * `data-search`, `data-preview`, `data-effect`); how each state looks and moves is up to the stylesheet,
 * so a skin can restyle it without touching this component.
 */
function SkillNodeView({ id, data, selected }: NodeProps<SkillFlowNode>) {
  const { name, status, description, cost, preview, search, effect } = data;
  const { mode, onEdit, onDelete, onPreview } = useContext(SkillNodeContext);
  const ref = useRef<HTMLDivElement>(null);
  const updateNodeInternals = useUpdateNodeInternals();

  // React Flow measures where the handles are when the node first appears, which is while
  // a new skill is still growing in: it would record them near the middle of the skill,
  // and connections would end there. Measuring again once an effect has finished puts
  // them right.
  const onAnimationEnd = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      updateNodeInternals(id);
    }
  };

  // A CSS animation only starts when its rule starts to apply. When the same effect plays
  // again, such as a second refused click, the attribute doesn't change, so start it over:
  // turn animations off, make the browser apply that, then turn them back on. This runs
  // before the browser paints, so the pause is never seen.
  const effectKey = effect?.key;
  useLayoutEffect(() => {
    const node = ref.current;
    if (effectKey === undefined || !node) {
      return;
    }
    node.style.animation = 'none';
    void node.offsetWidth;
    node.style.animation = '';
  }, [effectKey]);

  const style = effect && ({ '--effect-delay': `${effect.delayMs}ms` } as CSSProperties);
  // When the buttons go away with the pointer or focus still on Delete (the skill was
  // deselected), nothing tells the canvas they left, so its preview is taken back here.
  const hasButtons = mode === 'edit' && selected;
  useEffect(() => {
    if (!hasButtons) {
      return;
    }
    return () => {
      onPreview('hover', null);
      onPreview('focus', null);
    };
  }, [hasButtons, onPreview]);

  /** Shows what deleting would remove while the pointer or focus is on Delete. */
  const previewDelete = {
    onMouseEnter: () => onPreview('hover', { type: 'delete', id }),
    onMouseLeave: () => onPreview('hover', null),
    onFocus: () => onPreview('focus', { type: 'delete', id }),
    onBlur: () => onPreview('focus', null),
  };

  return (
    <>
      <div
        ref={ref}
        className={styles.node}
        data-status={status}
        data-search={search}
        data-preview={preview}
        data-effect={effect?.name}
        style={style}
        onAnimationEnd={onAnimationEnd}
      >
        <Handle type="target" position={Position.Top} className={styles.handle} />
        <div className={styles.heading}>
          <Icon name={STATUS_ICONS[status]} className={styles.icon} />
          <span className={styles.name}>{name}</span>
        </div>
        {description && <p className={styles.description}>{description}</p>}
        {cost !== undefined && <p className={styles.cost}>{formatCost(cost)}</p>}
        <Handle type="source" position={Position.Bottom} className={styles.handle} />
        {preview && <Icon name={PREVIEW_ICONS[preview]} size={14} className={styles.badge} />}
      </div>
      {/* Above the skill's right end, clear of the connection coming into its middle. */}
      <NodeToolbar
        isVisible={hasButtons}
        position={Position.Top}
        align="end"
        offset={8}
        // React Flow's own class names: a press on the buttons isn't the start of a pan
        // or a drag.
        className={`${styles.toolbar} nopan nodrag`}
      >
        <Tooltip label="Edit" shortcut={KEY_BINDINGS.editSkill.display} side="top">
          <button
            type="button"
            className={styles.action}
            aria-label={`Edit ${name}`}
            onClick={() => onEdit(id)}
          >
            <Icon name="edit" />
          </button>
        </Tooltip>
        <Tooltip label="Delete" shortcut={KEY_BINDINGS.deleteSkill.display} side="top">
          <button
            type="button"
            className={styles.action}
            data-danger
            aria-label={`Delete ${name}`}
            onClick={() => onDelete(id)}
            {...previewDelete}
          >
            <Icon name="trash" />
          </button>
        </Tooltip>
      </NodeToolbar>
    </>
  );
}

/** Memoized: React Flow re-renders nodes often, such as on every frame of a drag. */
export const SkillNode = memo(SkillNodeView);
