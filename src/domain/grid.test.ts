import { describe, expect, it } from 'vitest';
import { GRID_SIZE, snapToGrid } from './grid';

describe('snapToGrid', () => {
  it('moves a position to the nearest grid point', () => {
    expect(snapToGrid({ x: 29, y: 31 })).toEqual({ x: 20, y: 40 });
    expect(snapToGrid({ x: -9, y: -11 })).toEqual({ x: -0, y: -20 });
  });

  it('leaves a position on the grid where it is', () => {
    const onGrid = { x: 3 * GRID_SIZE, y: -2 * GRID_SIZE };
    expect(snapToGrid(onGrid)).toEqual(onGrid);
  });
});
