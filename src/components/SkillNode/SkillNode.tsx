import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { memo, useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { NodePreview } from '../../domain/preview';
import type { SearchState } from '../../domain/search';
import type { SkillStatus } from '../../domain/types';
import type { NodeEffect } from '../../feedback/effects';
import { Icon } from '../Icon/Icon';
import { PREVIEW_ICONS, STATUS_ICONS, STATUS_LABELS } from '../statusDisplay';
import styles from './SkillNode.module.css';

export type SkillNodeData = {
  name: string;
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
 * A skill on the canvas. Its status is shown three ways, never by color alone: an icon,
 * a text label, and the border style (dashed while locked). A preview adds an outline and
 * a badge with its own icon. A search outlines matches and fades out skills off their
 * paths.
 *
 * The node only describes its state through data attributes (`data-status`,
 * `data-search`, `data-preview`, `data-effect`); how each state looks and moves is up to the stylesheet,
 * so a skin can restyle it without touching this component.
 */
function SkillNodeView({ data }: NodeProps<SkillFlowNode>) {
  const { name, status, preview, search, effect } = data;
  const ref = useRef<HTMLDivElement>(null);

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
  return (
    <div
      ref={ref}
      className={styles.node}
      data-status={status}
      data-search={search}
      data-preview={preview}
      data-effect={effect?.name}
      style={style}
    >
      <Handle type="target" position={Position.Top} className={styles.handle} />
      <Icon name={STATUS_ICONS[status]} className={styles.icon} />
      <div className={styles.text}>
        <span className={styles.name}>{name}</span>
        <span className={styles.status}>{STATUS_LABELS[status]}</span>
      </div>
      <Handle type="source" position={Position.Bottom} className={styles.handle} />
      {preview && <Icon name={PREVIEW_ICONS[preview]} size={14} className={styles.badge} />}
    </div>
  );
}

/** Memoized: React Flow re-renders nodes often, such as on every frame of a drag. */
export const SkillNode = memo(SkillNodeView);
