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

/**
 * How much of each edge of the canvas is covered, in pixels, such as by panels floating
 * over it. What is left is the part the user can see.
 */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** The part of the canvas that isn't covered, in screen pixels from its top left corner. */
export function visibleArea(size: ScreenSize, insets: Insets): Rect {
  return {
    x: insets.left,
    y: insets.top,
    width: Math.max(0, size.width - insets.left - insets.right),
    height: Math.max(0, size.height - insets.top - insets.bottom),
  };
}

/** How far the view moves along one axis so `[start, end]` fits in the area's span. */
function shiftToFit(
  start: number,
  end: number,
  areaStart: number,
  areaLength: number,
  margin: number,
): number {
  const min = areaStart + margin;
  const max = areaStart + areaLength - margin;
  if (start < min || end - start > max - min) {
    // Off the start, or too big to fit: line its start up with the margin.
    return min - start;
  }
  if (end > max) {
    return max - end;
  }
  return 0;
}

/**
 * The viewport that shows `rect` whole, at least `margin` pixels inside `area` (the
 * visible part of the canvas, in screen pixels), moving the view as little as possible and
 * keeping the zoom. Returns `null` if `rect` is already in view. A rectangle bigger than
 * the area lines up with its top left corner.
 */
export function panToInclude(
  rect: Rect,
  viewport: Viewport,
  area: Rect,
  margin: number,
): Viewport | null {
  const { zoom } = viewport;
  const left = rect.x * zoom + viewport.x;
  const top = rect.y * zoom + viewport.y;
  const dx = shiftToFit(left, left + rect.width * zoom, area.x, area.width, margin);
  const dy = shiftToFit(top, top + rect.height * zoom, area.y, area.height, margin);
  if (dx === 0 && dy === 0) {
    return null;
  }
  return { x: viewport.x + dx, y: viewport.y + dy, zoom };
}

/** The viewport that puts the flow point `center` in the middle of `area`, at `zoom`. */
export function centerIn(center: { x: number; y: number }, area: Rect, zoom: number): Viewport {
  return {
    x: area.x + area.width / 2 - center.x * zoom,
    y: area.y + area.height / 2 - center.y * zoom,
    zoom,
  };
}

/**
 * The viewport that keeps what was in the middle of `previousArea` in the middle of
 * `area`, at the same zoom: for following the visible area as it changes size.
 */
export function keepCenter(viewport: Viewport, previousArea: Rect, area: Rect): Viewport {
  const { x, y, zoom } = viewport;
  const center = {
    x: (previousArea.x + previousArea.width / 2 - x) / zoom,
    y: (previousArea.y + previousArea.height / 2 - y) / zoom,
  };
  return centerIn(center, area, zoom);
}

/** Limits on a fit: the room left around it, in pixels, and the zoom levels allowed. */
export interface FitOptions {
  space: number;
  minZoom: number;
  maxZoom: number;
}

/**
 * The viewport that shows `bounds` (in flow coordinates) as large as it fits in `area`,
 * with `space` pixels to spare on every side, and centered in it. The zoom stays between
 * `minZoom` and `maxZoom`, so very large bounds can overflow the area.
 */
export function fitInArea(bounds: Rect, area: Rect, { space, minZoom, maxZoom }: FitOptions) {
  const fitZoom = Math.min(
    (area.width - 2 * space) / bounds.width,
    (area.height - 2 * space) / bounds.height,
  );
  const zoom = Math.min(maxZoom, Math.max(minZoom, fitZoom));
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  return centerIn(center, area, zoom);
}
