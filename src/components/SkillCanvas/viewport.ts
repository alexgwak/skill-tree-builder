import type { Viewport } from '@xyflow/react';

/** A rectangle on the canvas, in flow coordinates. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The size of the canvas on screen, in pixels. */
export interface ScreenSize {
  width: number;
  height: number;
}

/** How far the view moves along one axis so `[start, end]` fits in `[0, length]`. */
function shiftToFit(start: number, end: number, length: number, margin: number): number {
  if (start < margin || end - start > length - 2 * margin) {
    // Off the start, or too big to fit: line its start up with the margin.
    return margin - start;
  }
  if (end > length - margin) {
    return length - margin - end;
  }
  return 0;
}

/**
 * The viewport that shows `rect` whole, at least `margin` pixels inside the canvas's
 * edges, moving the view as little as possible and keeping the zoom. Returns `null` if
 * `rect` is already in view. A rectangle bigger than the canvas lines up with its top
 * left corner.
 */
export function panToInclude(
  rect: Rect,
  viewport: Viewport,
  size: ScreenSize,
  margin: number,
): Viewport | null {
  const { zoom } = viewport;
  const left = rect.x * zoom + viewport.x;
  const top = rect.y * zoom + viewport.y;
  const dx = shiftToFit(left, left + rect.width * zoom, size.width, margin);
  const dy = shiftToFit(top, top + rect.height * zoom, size.height, margin);
  if (dx === 0 && dy === 0) {
    return null;
  }
  return { x: viewport.x + dx, y: viewport.y + dy, zoom };
}
