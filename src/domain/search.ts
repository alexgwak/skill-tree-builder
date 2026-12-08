import { getAncestors } from './graph';
import type { SkillId, TreeState } from './types';

/** How a skill relates to the search. */
export type SearchState =
  /** Its name contains the search text. */
  | 'match'
  /** A match depends on it, directly or indirectly: it is on a match's path. */
  | 'path'
  /** Neither; shown faded out, or hidden by the filter. */
  | 'dimmed';

export interface SearchResult {
  /** The matching skills, top to bottom, then left to right, as they appear on the canvas. */
  matches: SkillId[];
  /** Every skill's state. */
  skills: Record<SkillId, SearchState>;
  /** Ids of the prerequisites on a match's path. */
  edges: Set<string>;
}

/**
 * Finds the skills whose name contains `query`, ignoring case and surrounding spaces,
 * and the paths that lead to them: every skill a match depends on, and the edges between
 * them. Every edge between two of those skills is on such a path, because the skill it
 * leads to is a match or comes before one.
 *
 * Returns `null` for a blank query: no search, so nothing is highlighted or faded.
 */
export function searchSkills(tree: TreeState, query: string): SearchResult | null {
  const needle = query.trim().toLocaleLowerCase();
  if (needle === '') {
    return null;
  }

  const matches = Object.values(tree.skills)
    .filter((skill) => skill.name.toLocaleLowerCase().includes(needle))
    .sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x)
    .map((skill) => skill.id);

  const skills: Record<SkillId, SearchState> = {};
  for (const id of Object.keys(tree.skills)) {
    skills[id] = 'dimmed';
  }
  for (const id of matches) {
    for (const ancestorId of getAncestors(tree, id)) {
      skills[ancestorId] = 'path';
    }
  }
  // Last, so a match that is also on another match's path counts as a match.
  for (const id of matches) {
    skills[id] = 'match';
  }

  const edges = new Set(
    tree.prerequisites
      .filter((edge) => skills[edge.source] !== 'dimmed' && skills[edge.target] !== 'dimmed')
      .map((edge) => edge.id),
  );
  return { matches, skills, edges };
}
