import { describe, expect, it } from 'vitest';
import { panToInclude } from './viewport';

const size = { width: 400, height: 300 };
const node = { x: 100, y: 100, width: 50, height: 20 };

describe('panToInclude', () => {
  it('leaves the view alone when the rectangle is already in it', () => {
    expect(panToInclude(node, { x: 0, y: 0, zoom: 1 }, size, 16)).toBeNull();
  });

  it('moves the view the least it can to bring the rectangle in, past the margin', () => {
    // On screen the node spans y 270 to 290: below the bottom margin at 284.
    expect(panToInclude(node, { x: 0, y: 170, zoom: 1 }, size, 16)).toEqual({
      x: 0,
      y: 164,
      zoom: 1,
    });
    // Off the left edge, at x -30.
    expect(panToInclude(node, { x: -130, y: 0, zoom: 1 }, size, 16)).toEqual({
      x: -84,
      y: 0,
      zoom: 1,
    });
  });

  it('works in screen pixels at any zoom, and keeps the zoom', () => {
    // At zoom 2 the node spans x 400 to 500 on screen: past the right margin at 384.
    expect(panToInclude(node, { x: 200, y: 0, zoom: 2 }, size, 16)).toEqual({
      x: 84,
      y: 0,
      zoom: 2,
    });
  });

  it('lines a rectangle bigger than the canvas up with its top left corner', () => {
    const wide = { x: 0, y: 0, width: 1000, height: 20 };
    expect(panToInclude(wide, { x: -500, y: 0, zoom: 1 }, size, 16)).toEqual({
      x: 16,
      y: 16,
      zoom: 1,
    });
  });
});
