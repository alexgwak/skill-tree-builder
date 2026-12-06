import { createId } from './id';
import type { Position, Skill, SkillId, TreeState } from './types';

/** What the skill form provides when creating a skill. */
export interface SkillInput {
  name: string;
  description?: string;
  cost?: number;
  position: Position;
}

/** Fields of a skill that can be edited after it is created. */
export type SkillChanges = Partial<Pick<Skill, 'name' | 'description' | 'cost'>>;

/**
 * Everything that can change a tree.
 *
 * New ids are generated when an action is created, never inside the reducer. That keeps
 * the reducer pure: React may call it twice with the same action (in Strict Mode), and
 * both calls must give the same result.
 */
export type TreeAction =
  | { type: 'skill/added'; skill: Omit<Skill, 'unlocked'>; prerequisiteIds: SkillId[] }
  | { type: 'skill/updated'; id: SkillId; changes: SkillChanges }
  | { type: 'skill/moved'; id: SkillId; position: Position }
  | { type: 'skill/deleted'; id: SkillId }
  | { type: 'skill/unlocked'; id: SkillId }
  | { type: 'skill/relocked'; id: SkillId }
  | { type: 'prerequisite/added'; source: SkillId; target: SkillId }
  | { type: 'prerequisite/removed'; source: SkillId; target: SkillId }
  | { type: 'prerequisites/set'; id: SkillId; prerequisiteIds: SkillId[] }
  | { type: 'tree/replaced'; tree: TreeState };

/** The action with the given type, e.g. `ActionOf<'skill/added'>`. */
export type ActionOf<T extends TreeAction['type']> = Extract<TreeAction, { type: T }>;

/**
 * Action creators, so components never build action objects by hand. Each returns its exact
 * action type, so callers can read generated values, such as the id of a new skill.
 */
export const treeActions = {
  addSkill: (input: SkillInput, prerequisiteIds: SkillId[] = []): ActionOf<'skill/added'> => ({
    type: 'skill/added',
    skill: { ...input, id: createId() },
    prerequisiteIds,
  }),
  updateSkill: (id: SkillId, changes: SkillChanges): ActionOf<'skill/updated'> => ({
    type: 'skill/updated',
    id,
    changes,
  }),
  moveSkill: (id: SkillId, position: Position): ActionOf<'skill/moved'> => ({
    type: 'skill/moved',
    id,
    position,
  }),
  deleteSkill: (id: SkillId): ActionOf<'skill/deleted'> => ({ type: 'skill/deleted', id }),
  unlockSkill: (id: SkillId): ActionOf<'skill/unlocked'> => ({ type: 'skill/unlocked', id }),
  /** Re-locks the skill and every unlocked skill that depends on it. */
  relockSkill: (id: SkillId): ActionOf<'skill/relocked'> => ({ type: 'skill/relocked', id }),
  addPrerequisite: (source: SkillId, target: SkillId): ActionOf<'prerequisite/added'> => ({
    type: 'prerequisite/added',
    source,
    target,
  }),
  removePrerequisite: (source: SkillId, target: SkillId): ActionOf<'prerequisite/removed'> => ({
    type: 'prerequisite/removed',
    source,
    target,
  }),
  /** Replaces all of a skill's prerequisites, as the skill form's multi-select does. */
  setPrerequisites: (id: SkillId, prerequisiteIds: SkillId[]): ActionOf<'prerequisites/set'> => ({
    type: 'prerequisites/set',
    id,
    prerequisiteIds,
  }),
  replaceTree: (tree: TreeState): ActionOf<'tree/replaced'> => ({ type: 'tree/replaced', tree }),
};
