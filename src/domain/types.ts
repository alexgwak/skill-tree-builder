/** Unique id of a skill. */
export type SkillId = string;

export interface Position {
  x: number;
  y: number;
}

export interface Skill {
  id: SkillId;
  name: string;
  description?: string;
  /** Optional cost of the skill, for example in skill points. */
  cost?: number;
  /** Where the skill sits on the canvas. */
  position: Position;
  /**
   * The only stored progress flag. A skill's status (locked, available or unlocked)
   * is derived from this flag and its prerequisites, never stored.
   */
  unlocked: boolean;
}

/** A directed edge: `source` must be unlocked before `target` can be. */
export interface Prerequisite {
  id: string;
  source: SkillId;
  target: SkillId;
}

/** Version of the saved data format, used to migrate older saves. */
export const TREE_VERSION = 1;

export interface TreeState {
  version: typeof TREE_VERSION;
  skills: Record<SkillId, Skill>;
  prerequisites: Prerequisite[];
}

/**
 * - `locked`: at least one prerequisite is not unlocked
 * - `available`: every prerequisite is unlocked, so the skill can be unlocked
 * - `unlocked`: the skill has been unlocked
 */
export type SkillStatus = 'locked' | 'available' | 'unlocked';

export function createEmptyTree(): TreeState {
  return { version: TREE_VERSION, skills: {}, prerequisites: [] };
}
