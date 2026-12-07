import { getDependentIds, getPrerequisiteIds } from '../../domain/graph';
import type { SkillId, TreeState } from '../../domain/types';

/**
 * The skill to move focus to once `id` is deleted, so keyboard users stay in the tree
 * near where they were: its first prerequisite, else its first dependent, else the
 * nearest other skill on the canvas. `null` when it is the only skill.
 */
export function findNeighbor(tree: TreeState, id: SkillId): SkillId | null {
  const connected = [...getPrerequisiteIds(tree, id), ...getDependentIds(tree, id)];
  if (connected[0] !== undefined) {
    return connected[0];
  }
  const skill = tree.skills[id];
  let nearest: { id: SkillId; distance: number } | null = null;
  for (const other of Object.values(tree.skills)) {
    if (other.id === id || !skill) {
      continue;
    }
    const distance = Math.hypot(
      other.position.x - skill.position.x,
      other.position.y - skill.position.y,
    );
    if (!nearest || distance < nearest.distance) {
      nearest = { id: other.id, distance };
    }
  }
  return nearest?.id ?? null;
}
