import type { SkillChanges, TreeAction } from './actions';
import type { Position, Skill, SkillId, TreeState } from './types';

/**
 * The single place where a tree changes. Pure: it never mutates `state`, and it returns
 * `state` itself when an action changes nothing (an unknown id, a move to the same spot),
 * so React can skip re-rendering.
 */
export function treeReducer(state: TreeState, action: TreeAction): TreeState {
  // No default case: TypeScript reports an error here if an action type is not handled.
  switch (action.type) {
    case 'skill/added':
      return addSkill(state, action.skill);
    case 'skill/updated':
      return updateSkill(state, action.id, action.changes);
    case 'skill/moved':
      return moveSkill(state, action.id, action.position);
    case 'skill/deleted':
      return deleteSkill(state, action.id);
    case 'tree/replaced':
      return action.tree;
  }
}

function withSkill(state: TreeState, skill: Skill): TreeState {
  return { ...state, skills: { ...state.skills, [skill.id]: skill } };
}

function addSkill(state: TreeState, skill: Omit<Skill, 'unlocked'>): TreeState {
  if (Object.hasOwn(state.skills, skill.id)) {
    return state;
  }
  return withSkill(state, { ...skill, unlocked: false });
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
