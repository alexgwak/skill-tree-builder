import { describe, expect, it } from 'vitest';
import { centerIn, fitInArea, keepCenter, NO_INSETS, panToInclude, visibleArea } from './viewport';

const area = { x: 0, y: 0, width: 400, height: 300 };
const node = { x: 100, y: 100, width: 50, height: 20 };

describe('visibleArea', () => {
  it('is the whole canvas when nothing covers it', () => {
    expect(visibleArea({ width: 400, height: 300 }, NO_INSETS)).toEqual(area);
  });

  it('leaves out the covered edges', () => {
    expect(
      visibleArea({ width: 400, height: 300 }, { top: 60, right: 100, bottom: 10, left: 10 }),
    ).toEqual({ x: 10, y: 60, width: 290, height: 230 });
  });

  it('is never smaller than nothing', () => {
    expect(
      visibleArea({ width: 100, height: 100 }, { top: 80, right: 80, bottom: 80, left: 80 }),
    ).toEqual({ x: 80, y: 80, width: 0, height: 0 });
  });
});

describe('panToInclude', () => {
  it('leaves the view alone when the rectangle is already in it', () => {
    expect(panToInclude(node, { x: 0, y: 0, zoom: 1 }, area, 16)).toBeNull();
  });

  it('moves the view the least it can to bring the rectangle in, past the margin', () => {
    // On screen the node spans y 270 to 290: below the bottom margin at 284.
    expect(panToInclude(node, { x: 0, y: 170, zoom: 1 }, area, 16)).toEqual({
      x: 0,
      y: 164,
      zoom: 1,
    });
    // Off the left edge, at x -30.
    expect(panToInclude(node, { x: -130, y: 0, zoom: 1 }, area, 16)).toEqual({
      x: -84,
      y: 0,
      zoom: 1,
    });
  });

  it('works in screen pixels at any zoom, and keeps the zoom', () => {
    // At zoom 2 the node spans x 400 to 500 on screen: past the right margin at 384.
    expect(panToInclude(node, { x: 200, y: 0, zoom: 2 }, area, 16)).toEqual({
      x: 84,
      y: 0,
      zoom: 2,
    });
  });

  it('keeps the rectangle clear of covered edges', () => {
    // The top 120 pixels are covered: the node, at y 100 to 120, is hidden under them.
    const uncovered = { x: 0, y: 120, width: 400, height: 180 };
    expect(panToInclude(node, { x: 0, y: 0, zoom: 1 }, uncovered, 16)).toEqual({
      x: 0,
      y: 36,
      zoom: 1,
    });
  });

  it('lines a rectangle bigger than the area up with its top left corner', () => {
    const wide = { x: 0, y: 0, width: 1000, height: 20 };
    expect(panToInclude(wide, { x: -500, y: 0, zoom: 1 }, area, 16)).toEqual({
      x: 16,
      y: 16,
      zoom: 1,
    });
  });
});

describe('centerIn', () => {
  it('puts the point in the middle of the area, at the zoom', () => {
    // The middle of the area is at (210, 150) on screen.
    expect(centerIn({ x: 50, y: 25 }, { x: 10, y: 50, width: 400, height: 200 }, 2)).toEqual({
      x: 110,
      y: 100,
      zoom: 2,
    });
  });
});

describe('fitInArea', () => {
  const visible = { x: 10, y: 50, width: 400, height: 200 };
  const limits = { space: 20, minZoom: 0.5, maxZoom: 1 };

  it('centers the bounds in the area, never zooming in past the limit', () => {
    // Small bounds would fit at zoom 4; the limit keeps it at 1.
    expect(fitInArea({ x: 0, y: 0, width: 40, height: 40 }, visible, limits)).toEqual({
      x: 190,
      y: 130,
      zoom: 1,
    });
  });

  it('zooms out until the bounds fit, with the space around them', () => {
    // 720 wide must fit in 400 - 2 * 20 = 360 pixels: zoom 0.5.
    expect(fitInArea({ x: 0, y: 0, width: 720, height: 100 }, visible, limits)).toEqual({
      x: 30,
      y: 125,
      zoom: 0.5,
    });
  });

  it('stops at the smallest zoom allowed', () => {
    expect(fitInArea({ x: 0, y: 0, width: 7200, height: 100 }, visible, limits).zoom).toBe(0.5);
  });
});

describe('keepCenter', () => {
  it('keeps what was in the middle of the old area in the middle of the new one', () => {
    // At zoom 2 the flow point (50, 25) is in the middle of the old area, at (210, 150).
    const viewport = { x: 110, y: 100, zoom: 2 };
    const before = { x: 10, y: 50, width: 400, height: 200 };
    const after = { x: 10, y: 50, width: 600, height: 400 };
    // The same point, in the new middle at (310, 250), at the same zoom.
    expect(keepCenter(viewport, before, after)).toEqual({ x: 210, y: 200, zoom: 2 });
  });

  it('changes nothing when the area hasn’t changed', () => {
    const viewport = { x: -40, y: 12, zoom: 0.75 };
    const same = { x: 0, y: 60, width: 800, height: 500 };
    expect(keepCenter(viewport, same, same)).toEqual(viewport);
  });
});
