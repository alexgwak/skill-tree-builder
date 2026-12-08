import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { memo } from 'react';
import type { NodePreview } from '../../domain/preview';
import type { SkillStatus } from '../../domain/types';
import { Icon } from '../Icon/Icon';
import { PREVIEW_ICONS, STATUS_ICONS, STATUS_LABELS } from '../statusDisplay';
import styles from './SkillNode.module.css';

export type SkillNodeData = {
  name: string;
  status: SkillStatus;
  /** How the action the user is about to take would affect this skill, if at all. */
  preview?: NodePreview | undefined;
};

export type SkillFlowNode = Node<SkillNodeData, 'skill'>;

/**
 * A skill on the canvas. Its status is shown three ways, never by color alone: an icon,
 * a text label, and the border style (dashed while locked). A preview adds an outline and
 * a badge with its own icon.
 *
 * The node only describes its state through `data-status`; how each state looks is up to
 * the stylesheet, so a skin can restyle it without touching this component.
 */
function SkillNodeView({ data }: NodeProps<SkillFlowNode>) {
  const { name, status, preview } = data;
  return (
    <div className={styles.node} data-status={status} data-preview={preview}>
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
