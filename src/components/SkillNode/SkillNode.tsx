import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { memo } from 'react';
import type { SkillStatus } from '../../domain/types';
import { Icon, type IconName } from '../Icon/Icon';
import { STATUS_LABELS } from '../statusLabels';
import styles from './SkillNode.module.css';

export type SkillNodeData = {
  name: string;
  status: SkillStatus;
};

export type SkillFlowNode = Node<SkillNodeData, 'skill'>;

const STATUS_ICONS: Record<SkillStatus, IconName> = {
  locked: 'lock',
  available: 'unlock',
  unlocked: 'check',
};

/**
 * A skill on the canvas. Its status is shown three ways, never by color alone: an icon,
 * a text label, and the border style (dashed while locked).
 *
 * The node only describes its state through `data-status`; how each state looks is up to
 * the stylesheet, so a skin can restyle it without touching this component.
 */
function SkillNodeView({ data }: NodeProps<SkillFlowNode>) {
  const { name, status } = data;
  return (
    <div className={styles.node} data-status={status}>
      <Handle type="target" position={Position.Top} className={styles.handle} />
      <Icon name={STATUS_ICONS[status]} className={styles.icon} />
      <div className={styles.text}>
        <span className={styles.name}>{name}</span>
        <span className={styles.status}>{STATUS_LABELS[status]}</span>
      </div>
      <Handle type="source" position={Position.Bottom} className={styles.handle} />
    </div>
  );
}

/** Memoized: React Flow re-renders nodes often, such as on every frame of a drag. */
export const SkillNode = memo(SkillNodeView);
