import {
  getMissingPrerequisites,
  getNewlyAvailable,
  getPrerequisiteIds,
  getRelockCascade,
} from '../../domain/graph';
import type { SkillId, SkillStatus, TreeState } from '../../domain/types';
import { formatList } from '../formatList';

/** How many names a description lists before summing up the rest. */
const MAX_NAMES = 5;

function names(tree: TreeState, ids: SkillId[]): string {
  const listed = ids.slice(0, MAX_NAMES).map((id) => tree.skills[id]?.name ?? id);
  const rest = ids.length - listed.length;
  return formatList(rest > 0 ? [...listed, `${rest} more`] : listed);
}

/**
 * What a screen reader hears after a skill's name and status: how far along its
 * prerequisites are, and what acting on it would change. The same information the canvas
 * shows in its previews, e.g. "2 of 2 prerequisites unlocked. Unlocking makes c available."
 */
export function describeSkill(tree: TreeState, id: SkillId, status: SkillStatus): string {
  const total = getPrerequisiteIds(tree, id).length;
  const missing = status === 'unlocked' ? [] : getMissingPrerequisites(tree, id);
  const progress =
    total === 0
      ? 'No prerequisites.'
      : `${total - missing.length} of ${total} ${total === 1 ? 'prerequisite' : 'prerequisites'} unlocked.`;

  switch (status) {
    case 'locked':
      return `${progress} Unlock ${names(tree, missing)} first.`;
    case 'available': {
      const freed = getNewlyAvailable(tree, id);
      return freed.length === 0
        ? progress
        : `${progress} Unlocking makes ${names(tree, freed)} available.`;
    }
    case 'unlocked': {
      const alsoRelocked = getRelockCascade(tree, id).slice(1);
      return alsoRelocked.length === 0
        ? progress
        : `${progress} Re-locking also re-locks ${names(tree, alsoRelocked)}.`;
    }
  }
}
