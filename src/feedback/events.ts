import type { SkillId } from '../domain/types';

/** Skills that a new prerequisite re-locked, and the prerequisites now missing. */
export interface RequirementRelock {
  /** The skill that gained the prerequisite first, then the skills after it, nearest first. */
  relocked: SkillId[];
  required: SkillId[];
}

/**
 * Something that happened to the tree, or was refused. Announcements, toasts, animations
 * and sounds all respond to these events, so what each of them says can't drift apart.
 *
 * Events name skills by id. Whoever reports one also passes the tree as it is afterwards,
 * so the skills' names can be looked up.
 */
export type FeedbackEvent =
  | { type: 'skill/created'; id: SkillId }
  | { type: 'skill/edited'; id: SkillId; relock: RequirementRelock | null }
  /** By name: the skill is gone from the tree. */
  | { type: 'skill/deleted'; name: string }
  /** `available`: the skills it made available. */
  | { type: 'skill/unlocked'; id: SkillId; available: SkillId[] }
  /** The skill first, then the skills after it, nearest first. */
  | { type: 'skill/relocked'; ids: SkillId[] }
  | {
      type: 'prerequisite/added';
      source: SkillId;
      target: SkillId;
      relock: RequirementRelock | null;
    }
  /** `available`: removing it left the target with nothing more to wait for. */
  | { type: 'prerequisite/removed'; source: SkillId; target: SkillId; available: boolean }
  /** A locked skill can't be unlocked; `missing` are its prerequisites that aren't unlocked. */
  | { type: 'unlock/rejected'; id: SkillId; missing: SkillId[] }
  /** `path` leads from `target` to `source`: the loop the connection would close. */
  | {
      type: 'connection/rejected';
      reason: 'cycle';
      source: SkillId;
      target: SkillId;
      path: SkillId[];
    }
  | { type: 'connection/rejected'; reason: 'duplicate'; source: SkillId; target: SkillId }
  /** How many skills match the search, once typing has paused. */
  | { type: 'search/matched'; count: number }
  | { type: 'tree/load-failed' }
  | { type: 'tree/repaired' }
  | { type: 'tree/save-failed' };
