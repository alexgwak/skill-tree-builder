import type { SkillId, TreeState } from '../domain/types';

const listFormat = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

/** Joins names into a readable list: "a", "a and b", "a, b, and c". */
export function formatList(items: readonly string[]): string {
  return listFormat.format(items);
}

/** How many names a sentence lists before summing up the rest. */
const MAX_NAMES = 5;

/**
 * Names the skills in a readable list. Long lists end with a count instead, so a sentence
 * stays short enough to read or hear: "a, b, c, d, e, and 2 more".
 */
export function formatSkillNames(tree: TreeState, ids: readonly SkillId[]): string {
  const listed = ids.slice(0, MAX_NAMES).map((id) => tree.skills[id]?.name ?? id);
  const rest = ids.length - listed.length;
  return formatList(rest > 0 ? [...listed, `${rest} more`] : listed);
}
