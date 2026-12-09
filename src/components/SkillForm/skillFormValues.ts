import { getDescendants, getPrerequisiteIds } from '../../domain/graph';
import type { Skill, SkillId, TreeState } from '../../domain/types';

/**
 * A skill shows its name on one line and its description on three, so both are kept to
 * lengths that fit there. Text that is unusually wide can still be cut short on the skill.
 */
export const NAME_MAX_LENGTH = 24;
export const DESCRIPTION_MAX_LENGTH = 90;
export const COST_MAX = 999;

/** What the form's fields hold while the user types: text, as entered. */
export interface SkillFormValues {
  name: string;
  description: string;
  cost: string;
  prerequisiteIds: SkillId[];
}

export type SkillFormErrors = Partial<Record<'name' | 'description' | 'cost', string>>;

/** A valid submission, cleaned up: trimmed text, a number for cost, blanks left out. */
export interface SkillFormResult {
  name: string;
  description?: string;
  cost?: number;
  prerequisiteIds: SkillId[];
}

/** One skill in the prerequisites checklist. */
export interface PrerequisiteOption {
  id: SkillId;
  name: string;
  /** Set when choosing this skill would create a cycle, because it already needs this one. */
  blocked: boolean;
}

/** The form's starting values: empty for a new skill, or the skill's current values. */
export function getInitialValues(tree: TreeState, skill?: Skill): SkillFormValues {
  return {
    name: skill?.name ?? '',
    description: skill?.description ?? '',
    cost: skill?.cost === undefined ? '' : String(skill.cost),
    prerequisiteIds: skill ? getPrerequisiteIds(tree, skill.id) : [],
  };
}

/**
 * Checks the fields and returns a message for each problem, worded to say how to fix it.
 * Names must be unique (ignoring case and surrounding spaces), since a skill's name is how
 * people tell skills apart, on the canvas and in screen reader announcements.
 */
export function validateSkillForm(
  values: SkillFormValues,
  tree: TreeState,
  editingId?: SkillId,
): SkillFormErrors {
  const errors: SkillFormErrors = {};
  const name = values.name.trim();
  if (name === '') {
    errors.name = 'Enter a name.';
  } else if (name.length > NAME_MAX_LENGTH) {
    errors.name = `Use ${NAME_MAX_LENGTH} characters or fewer.`;
  } else if (
    Object.values(tree.skills).some(
      (skill) => skill.id !== editingId && skill.name.trim().toLowerCase() === name.toLowerCase(),
    )
  ) {
    errors.name = 'Another skill already has this name.';
  }

  if (values.description.trim().length > DESCRIPTION_MAX_LENGTH) {
    errors.description = `Use ${DESCRIPTION_MAX_LENGTH} characters or fewer.`;
  }

  const cost = values.cost.trim();
  if (cost !== '' && !(/^\d+$/.test(cost) && Number(cost) <= COST_MAX)) {
    errors.cost = `Enter a whole number from 0 to ${COST_MAX}, or leave it empty.`;
  }
  return errors;
}

/** Turns valid field values into a result. Call only once `validateSkillForm` passes. */
export function toSkillFormResult(values: SkillFormValues): SkillFormResult {
  const result: SkillFormResult = {
    name: values.name.trim(),
    prerequisiteIds: values.prerequisiteIds,
  };
  const description = values.description.trim();
  if (description !== '') {
    result.description = description;
  }
  if (values.cost.trim() !== '') {
    result.cost = Number(values.cost.trim());
  }
  return result;
}

/**
 * Every skill that could be a prerequisite of `skillId`, sorted by name. Skills that
 * already depend on it, directly or indirectly, are blocked: choosing one would create a
 * cycle. A new skill (`skillId` undefined) has nothing depending on it, so nothing is blocked.
 */
export function getPrerequisiteOptions(tree: TreeState, skillId?: SkillId): PrerequisiteOption[] {
  const dependents = new Set(skillId ? getDescendants(tree, skillId) : []);
  return Object.values(tree.skills)
    .filter((skill) => skill.id !== skillId)
    .map((skill) => ({ id: skill.id, name: skill.name, blocked: dependents.has(skill.id) }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}
