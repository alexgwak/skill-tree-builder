import { snapToGrid } from '../../domain/grid';
import type { Position, SkillId, TreeState } from '../../domain/types';

/** Roughly the size of a skill node, used to place new skills before they are measured. */
export const NODE_SIZE = { width: 176, height: 52 };

/**
 * Space to keep between a new skill and its neighbors. With the skill's size, each adds up
 * to a whole number of grid steps, so every spot that is tried is on the grid.
 */
const GAP = { x: 44, y: 48 };

/** How far below its prerequisites a new skill goes: also a whole number of grid steps. */
const ROW_SPACING = NODE_SIZE.height + 108;

/** How many grid steps to search in each direction for a free spot. */
const SEARCH_RADIUS = 8;

/**
 * Where to put a new skill.
 *
 * A skill with prerequisites goes one row below them, centred under them, so the tree
 * reads top to bottom. Any other skill goes in the middle of what the user is looking at
 * (`viewCenter`). Either way, it goes on the grid, at the nearest spot where it doesn't
 * overlap another skill.
 */
export function placeNewSkill(
  tree: TreeState,
  prerequisiteIds: SkillId[],
  viewCenter: Position,
): Position {
  const prerequisites = prerequisiteIds.flatMap((id) => tree.skills[id] ?? []);
  const anchor =
    prerequisites.length > 0
      ? {
          x: prerequisites.reduce((sum, skill) => sum + skill.position.x, 0) / prerequisites.length,
          y: Math.max(...prerequisites.map((skill) => skill.position.y)) + ROW_SPACING,
        }
      : {
          x: viewCenter.x - NODE_SIZE.width / 2,
          y: viewCenter.y - NODE_SIZE.height / 2,
        };
  return findFreeSpot(tree, snapToGrid(anchor));
}

/** The free spot nearest to `start`, searching a grid of node-sized steps around it. */
function findFreeSpot(tree: TreeState, start: Position): Position {
  const taken = Object.values(tree.skills).map((skill) => skill.position);
  const overlaps = (position: Position) =>
    taken.some(
      (other) =>
        Math.abs(other.x - position.x) < NODE_SIZE.width + GAP.x &&
        Math.abs(other.y - position.y) < NODE_SIZE.height + GAP.y,
    );

  const steps = [];
  for (let column = -SEARCH_RADIUS; column <= SEARCH_RADIUS; column++) {
    for (let row = -SEARCH_RADIUS; row <= SEARCH_RADIUS; row++) {
      steps.push({ column, row });
    }
  }
  // Nearest first; on a tie, prefer the same row, then going right and down.
  steps.sort(
    (a, b) =>
      Math.hypot(a.column, a.row) - Math.hypot(b.column, b.row) ||
      Math.abs(a.row) - Math.abs(b.row) ||
      b.column - a.column ||
      b.row - a.row,
  );

  for (const { column, row } of steps) {
    const position = {
      x: start.x + column * (NODE_SIZE.width + GAP.x),
      y: start.y + row * (NODE_SIZE.height + GAP.y),
    };
    if (!overlaps(position)) {
      return position;
    }
  }
  // The whole area is full; overlapping is better than refusing to add the skill.
  return start;
}
