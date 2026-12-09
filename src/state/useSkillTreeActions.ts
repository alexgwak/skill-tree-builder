import { useEffect, useMemo, useRef } from 'react';
import {
  treeActions,
  type SkillChanges,
  type SkillInput,
  type TreeAction,
} from '../domain/actions';
import {
  getMissingPrerequisites,
  getNewlyAvailable,
  getPrerequisiteIds,
  getRelockCascade,
  getStatus,
  validateConnection,
} from '../domain/graph';
import { treeReducer } from '../domain/reducer';
import type { Position, SkillId, TreeState } from '../domain/types';
import type { RequirementRelock } from '../feedback/events';
import { useFeedback } from '../feedback/useFeedback';
import { useSkillTree, useSkillTreeDispatch } from './useSkillTree';

export interface SkillTreeActions {
  /** Adds a skill and returns its id. */
  addSkill: (input: SkillInput, prerequisiteIds: SkillId[]) => SkillId;
  /** Saves a skill's details, and its prerequisites if they changed. */
  editSkill: (id: SkillId, changes: SkillChanges, prerequisiteIds: SkillId[]) => void;
  deleteSkill: (id: SkillId) => void;
  moveSkill: (id: SkillId, position: Position) => void;
  /** Unlocks an available skill. A locked one is refused, saying what it still needs. */
  unlockSkill: (id: SkillId) => void;
  /** Re-locks a skill and every unlocked skill after it. Callers confirm first if needed. */
  relockSkill: (id: SkillId) => void;
  /** Adds the prerequisite `source → target`, or explains why it can't be added. */
  connect: (source: SkillId, target: SkillId) => void;
  /** Removes the prerequisite `source → target`. */
  disconnect: (source: SkillId, target: SkillId) => void;
  /**
   * Moves a prerequisite: `from` is removed and `to` added, as one change. If `to` can't
   * be added, nothing changes and the reason is explained.
   */
  reconnect: (
    from: { source: SkillId; target: SkillId },
    to: { source: SkillId; target: SkillId },
  ) => void;
}

/** Whether two lists hold the same ids, in any order. */
function sameIds(a: SkillId[], b: SkillId[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

/**
 * What a new prerequisite of `id` re-locked: `id` and everything after it, if `id` was
 * unlocked and no longer is. Nothing else can be re-locked by a skill gaining a
 * prerequisite, so the cascade from `id` is exactly what changed.
 */
function relockedBy(before: TreeState, after: TreeState, id: SkillId): RequirementRelock | null {
  if (!before.skills[id]?.unlocked || after.skills[id]?.unlocked !== false) {
    return null;
  }
  return { relocked: getRelockCascade(before, id), required: getMissingPrerequisites(after, id) };
}

/**
 * Every change a user makes to the tree, with its feedback. Each action is checked first,
 * so a refused one is explained instead of silently ignored; then it is sent to the
 * reducer, and what it changed is reported (see `FeedbackEvent`).
 *
 * The reducer is pure, so running it here gives exactly the tree React will have next.
 * Must be used inside a `SkillTreeProvider` and a `FeedbackProvider`.
 */
export function useSkillTreeActions(): SkillTreeActions {
  const tree = useSkillTree();
  const dispatch = useSkillTreeDispatch();
  const report = useFeedback();

  // The tree as the last action left it. Several actions can run before React renders
  // again, such as the two parts of an edit, and each must start where the last one ended.
  const latest = useRef(tree);
  useEffect(() => {
    latest.current = tree;
  }, [tree]);

  return useMemo(() => {
    const apply = (action: TreeAction): TreeState => {
      const after = treeReducer(latest.current, action);
      latest.current = after;
      dispatch(action);
      return after;
    };

    return {
      addSkill: (input, prerequisiteIds) => {
        const action = treeActions.addSkill(input, prerequisiteIds);
        report({ type: 'skill/created', id: action.skill.id }, apply(action));
        return action.skill.id;
      },

      editSkill: (id, changes, prerequisiteIds) => {
        const before = latest.current;
        let after = apply(treeActions.updateSkill(id, changes));
        if (!sameIds(prerequisiteIds, getPrerequisiteIds(before, id))) {
          after = apply(treeActions.setPrerequisites(id, prerequisiteIds));
        }
        report({ type: 'skill/edited', id, relock: relockedBy(before, after, id) }, after);
      },

      deleteSkill: (id) => {
        const skill = latest.current.skills[id];
        if (skill) {
          report({ type: 'skill/deleted', name: skill.name }, apply(treeActions.deleteSkill(id)));
        }
      },

      moveSkill: (id, position) => {
        apply(treeActions.moveSkill(id, position));
      },

      unlockSkill: (id) => {
        const before = latest.current;
        if (!Object.hasOwn(before.skills, id)) {
          return;
        }
        const status = getStatus(before, id);
        if (status === 'locked') {
          report(
            { type: 'unlock/rejected', id, missing: getMissingPrerequisites(before, id) },
            before,
          );
        } else if (status === 'available') {
          const available = getNewlyAvailable(before, id);
          report({ type: 'skill/unlocked', id, available }, apply(treeActions.unlockSkill(id)));
        }
      },

      relockSkill: (id) => {
        const ids = getRelockCascade(latest.current, id);
        if (ids.length > 0) {
          report({ type: 'skill/relocked', ids }, apply(treeActions.relockSkill(id)));
        }
      },

      connect: (source, target) => {
        const before = latest.current;
        const check = validateConnection(before, source, target);
        if (check.ok) {
          const after = apply(treeActions.addPrerequisite(source, target));
          report(
            {
              type: 'prerequisite/added',
              source,
              target,
              relock: relockedBy(before, after, target),
            },
            after,
          );
        } else if (check.reason === 'cycle') {
          report(
            { type: 'connection/rejected', reason: 'cycle', source, target, path: check.path },
            before,
          );
        } else if (check.reason === 'duplicate') {
          report({ type: 'connection/rejected', reason: 'duplicate', source, target }, before);
        }
        // A skill dropped on itself, or an unknown skill: nothing to explain.
      },

      disconnect: (source, target) => {
        const before = latest.current;
        if (
          !before.prerequisites.some((edge) => edge.source === source && edge.target === target)
        ) {
          return;
        }
        const after = apply(treeActions.removePrerequisite(source, target));
        const available =
          getStatus(before, target) === 'locked' && getStatus(after, target) === 'available';
        report({ type: 'prerequisite/removed', source, target, available }, after);
      },

      reconnect: (from, to) => {
        if (from.source === to.source && from.target === to.target) {
          return; // Dropped back where it was.
        }
        const before = latest.current;
        // Checked against the tree without the old connection, which is what will be left.
        const without = treeReducer(
          before,
          treeActions.removePrerequisite(from.source, from.target),
        );
        const check = validateConnection(without, to.source, to.target);
        if (check.ok) {
          apply(treeActions.removePrerequisite(from.source, from.target));
          const after = apply(treeActions.addPrerequisite(to.source, to.target));
          report(
            {
              type: 'prerequisite/added',
              source: to.source,
              target: to.target,
              relock: relockedBy(before, after, to.target),
            },
            after,
          );
        } else if (check.reason === 'cycle') {
          report(
            {
              type: 'connection/rejected',
              reason: 'cycle',
              source: to.source,
              target: to.target,
              path: check.path,
            },
            before,
          );
        } else if (check.reason === 'duplicate') {
          report({ type: 'connection/rejected', reason: 'duplicate', ...to }, before);
        }
      },
    };
  }, [dispatch, report]);
}
