import {
  getMissingPrerequisites,
  getNewlyAvailable,
  getPrerequisiteIds,
  getRelockCascade,
} from '../../domain/graph';
import type { SkillId, SkillStatus, TreeState } from '../../domain/types';
import { formatCost } from '../formatCost';
import { formatSkillNames } from '../formatList';

/**
 * What a screen reader hears after a skill's name and status: its description and cost,
 * how far along its prerequisites are, and what acting on it would change. The same
 * information the canvas shows on the skill and in its previews, e.g. "Costs 2 points. 2 of 2
 * prerequisites unlocked. Unlocking makes c available."
 */
export function describeSkill(tree: TreeState, id: SkillId, status: SkillStatus): string {
  const skill = tree.skills[id];
  const details = [
    skill?.description &&
      (/[.!?]$/.test(skill.description) ? skill.description : `${skill.description}.`),
    skill?.cost !== undefined && `Costs ${formatCost(skill.cost)}.`,
  ].filter(Boolean);
  return [...details, describeProgress(tree, id, status)].join(' ');
}

function describeProgress(tree: TreeState, id: SkillId, status: SkillStatus): string {
  const total = getPrerequisiteIds(tree, id).length;
  const missing = status === 'unlocked' ? [] : getMissingPrerequisites(tree, id);
  const progress =
    total === 0
      ? 'No prerequisites.'
      : `${total - missing.length} of ${total} ${total === 1 ? 'prerequisite' : 'prerequisites'} unlocked.`;

  switch (status) {
    case 'locked':
      return `${progress} Unlock ${formatSkillNames(tree, missing)} first.`;
    case 'available': {
      const freed = getNewlyAvailable(tree, id);
      return freed.length === 0
        ? progress
        : `${progress} Unlocking makes ${formatSkillNames(tree, freed)} available.`;
    }
    case 'unlocked': {
      const alsoRelocked = getRelockCascade(tree, id).slice(1);
      return alsoRelocked.length === 0
        ? progress
        : `${progress} Re-locking also re-locks ${formatSkillNames(tree, alsoRelocked)}.`;
    }
  }
}
