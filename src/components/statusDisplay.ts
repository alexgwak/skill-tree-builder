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
