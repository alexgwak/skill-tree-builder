import type { NodePreview } from '../domain/preview';
import type { SkillStatus } from '../domain/types';
import type { IconName } from './Icon/Icon';

/** How each status is named on screen and to screen readers. */
export const STATUS_LABELS: Record<SkillStatus, string> = {
  locked: 'Locked',
  available: 'Available',
  unlocked: 'Unlocked',
};

/** The icon that shows each status, so it never depends on color alone. */
export const STATUS_ICONS: Record<SkillStatus, IconName> = {
  locked: 'lock',
  available: 'unlock',
  unlocked: 'check',
};

/** The icon a skill shows while it is part of a consequence preview. */
export const PREVIEW_ICONS: Record<NodePreview, IconName> = {
  relock: 'alert',
  remove: 'trash',
  gain: 'unlock',
  needed: 'key',
};
