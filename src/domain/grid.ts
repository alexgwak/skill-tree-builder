import type { Position } from './types';

/**
 * The spacing of the canvas's grid, in pixels. Skills sit on it: a skill's top left corner
 * is always on a grid point, so skills line up with each other, and the connections
 * between skills in a column run straight.
 */
export const GRID_SIZE = 20;

/** The grid point nearest to the position. */
export function snapToGrid({ x, y }: Position): Position {
  return {
    x: Math.round(x / GRID_SIZE) * GRID_SIZE,
    y: Math.round(y / GRID_SIZE) * GRID_SIZE,
  };
}
