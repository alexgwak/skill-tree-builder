import type { Skill } from './types';

/**
 * How far apart, in canvas pixels, the tops of two skills can be and still count as one
 * row. Skills placed by hand rarely line up exactly.
 */
export const ROW_TOLERANCE = 32;

/**
 * The skills in the order they read on the canvas: row by row from the top, and left to
 * right within a row. A row starts at its topmost skill and takes every skill whose top is
 * within `ROW_TOLERANCE` of it.
 */
export function inReadingOrder<T extends Pick<Skill, 'position'>>(skills: readonly T[]): T[] {
  const byTop = [...skills].sort((a, b) => a.position.y - b.position.y);
  const rows: T[][] = [];
  for (const skill of byTop) {
    const row = rows.at(-1);
    const rowTop = row?.[0]?.position.y;
    if (row && rowTop !== undefined && skill.position.y - rowTop <= ROW_TOLERANCE) {
      row.push(skill);
    } else {
      rows.push([skill]);
    }
  }
  return rows.flatMap((row) => row.sort((a, b) => a.position.x - b.position.x));
}
