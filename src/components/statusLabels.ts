import type { SkillStatus } from '../domain/types';

/** How each status is named on screen and to screen readers. */
export const STATUS_LABELS: Record<SkillStatus, string> = {
  locked: 'Locked',
  available: 'Available',
  unlocked: 'Unlocked',
};
