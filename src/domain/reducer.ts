import type { SkillChanges, TreeAction } from './actions';
import {
  getDescendants,
  getMissingPrerequisites,
  getRelockCascade,
  getStatus,
  prerequisiteId,
  validateConnection,
} from './graph';
import type { Position, Prerequisite, Skill, SkillId, TreeState } from './types';

/**
 * The single place where a tree changes. Pure: it never mutates `state`, and it returns
 * `state` itself when an action changes nothing (an unknown id, a move to the same spot,
 * a rejected connection), so React can skip re-rendering.
 *
 * Invalid edges are rejected here as a safety net. The UI checks connections before
 * dispatching, so it can explain a rejection to the user.
 */
export function treeReducer(state: TreeState, action: TreeAction): TreeState {
  // No default case: TypeScript reports an error here if an action type is not handled.
  switch (action.type) {
    case 'skill/added':
      return addSkill(state, action.skill, action.prerequisiteIds);
    case 'skill/updated':
      return updateSkill(state, action.id, action.changes);
    case 'skill/moved':
      return moveSkill(state, action.id, action.position);
    case 'skill/deleted':
      return deleteSkill(state, action.id);
    case 'skill/unlocked':
      return unlockSkill(state, action.id);
    case 'skill/relocked':
      return relock(state, getRelockCascade(state, action.id));
    case 'prerequisite/added':
      return addPrerequisite(state, action.source, action.target);
    case 'prerequisite/removed':
      return removePrerequisite(state, action.source, action.target);
    case 'prerequisites/set':
      return setPrerequisites(state, action.id, action.prerequisiteIds);
    case 'tree/replaced':
      return action.tree;
  }
}

/**
 * Restores the core rule: an unlocked skill always has all of its prerequisites unlocked.
 *
 * Every unlocked skill with a prerequisite that isn't unlocked is re-locked, together with
 * everything that depends on it. One pass is enough: any skill that depends on a re-locked
 * skill is one of its descendants, so it is re-locked in the same pass.
 *
 * Returns `state` itself when the rule already holds.
 */
export function enforceInvariants(state: TreeState): TreeState {
  const broken = Object.values(state.skills).filter(
    (skill) => skill.unlocked && getMissingPrerequisites(state, skill.id).length > 0,
  );
  if (broken.length === 0) {
    return state;
  }
  const toRelock = new Set<SkillId>();
  for (const skill of broken) {
    toRelock.add(skill.id);
    for (const descendantId of getDescendants(state, skill.id)) {
      toRelock.add(descendantId);
    }
  }
  return relock(state, toRelock);
}

/** Re-locks the given skills. Returns `state` itself if none of them is unlocked. */
function relock(state: TreeState, ids: Iterable<SkillId>): TreeState {
  const toRelock = [...ids].filter((id) => state.skills[id]?.unlocked);
  if (toRelock.length === 0) {
    return state;
  }
  const skills = { ...state.skills };
  for (const id of toRelock) {
    const skill = skills[id];
    if (skill?.unlocked) {
      skills[id] = { ...skill, unlocked: false };
    }
  }
  return { ...state, skills };
}

function withSkill(state: TreeState, skill: Skill): TreeState {
  return { ...state, skills: { ...state.skills, [skill.id]: skill } };
}

function createEdge(source: SkillId, target: SkillId): Prerequisite {
  return { id: prerequisiteId(source, target), source, target };
}

function addSkill(
  state: TreeState,
  skill: Omit<Skill, 'unlocked'>,
  prerequisiteIds: SkillId[],
): TreeState {
  if (Object.hasOwn(state.skills, skill.id)) {
    return state;
  }
  const added = withSkill(state, { ...skill, unlocked: false });
  return prerequisiteIds.length > 0 ? setPrerequisites(added, skill.id, prerequisiteIds) : added;
}

function updateSkill(state: TreeState, id: SkillId, changes: SkillChanges): TreeState {
  const skill = state.skills[id];
  if (!skill) {
    return state;
  }
  return withSkill(state, { ...skill, ...changes });
}

function moveSkill(state: TreeState, id: SkillId, position: Position): TreeState {
  const skill = state.skills[id];
  if (!skill || (skill.position.x === position.x && skill.position.y === position.y)) {
    return state;
  }
  return withSkill(state, { ...skill, position });
}

/**
 * Removes a skill and every edge connected to it. Skills that depended on it lose a
 * prerequisite, which can only make them easier to unlock, so the core rule still holds.
 */
function deleteSkill(state: TreeState, id: SkillId): TreeState {
  if (!Object.hasOwn(state.skills, id)) {
    return state;
  }
  const skills = { ...state.skills };
  delete skills[id];
  return {
    ...state,
    skills,
    prerequisites: state.prerequisites.filter((edge) => edge.source !== id && edge.target !== id),
  };
}

/** Unlocks a skill, but only if it is available: every prerequisite is unlocked. */
function unlockSkill(state: TreeState, id: SkillId): TreeState {
  const skill = state.skills[id];
  if (!skill || getStatus(state, id) !== 'available') {
    return state;
  }
  return withSkill(state, { ...skill, unlocked: true });
}

/**
 * Adds `source → target` if it is valid. If `target` is unlocked but `source` isn't, the
 * target no longer meets its prerequisites, so it and everything after it are re-locked.
 */
function addPrerequisite(state: TreeState, source: SkillId, target: SkillId): TreeState {
  if (!validateConnection(state, source, target).ok) {
    return state;
  }
  return enforceInvariants({
    ...state,
    prerequisites: [...state.prerequisites, createEdge(source, target)],
  });
}

/** Removing an edge can only make skills easier to unlock, so the core rule still holds. */
function removePrerequisite(state: TreeState, source: SkillId, target: SkillId): TreeState {
  const prerequisites = state.prerequisites.filter(
    (edge) => edge.source !== source || edge.target !== target,
  );
  return prerequisites.length === state.prerequisites.length ? state : { ...state, prerequisites };
}

/**
 * Replaces all of a skill's prerequisites. Starts from no prerequisites and adds each
 * requested one in order, skipping any that would be invalid (unknown, the skill itself,
 * a repeat, or one that creates a cycle). Then re-locks whatever no longer qualifies.
 */
function setPrerequisites(state: TreeState, id: SkillId, prerequisiteIds: SkillId[]): TreeState {
  if (!Object.hasOwn(state.skills, id)) {
    return state;
  }
  let next: TreeState = {
    ...state,
    prerequisites: state.prerequisites.filter((edge) => edge.target !== id),
  };
  for (const sourceId of prerequisiteIds) {
    if (validateConnection(next, sourceId, id).ok) {
      next = { ...next, prerequisites: [...next.prerequisites, createEdge(sourceId, id)] };
    }
  }
  return enforceInvariants(next);
}
