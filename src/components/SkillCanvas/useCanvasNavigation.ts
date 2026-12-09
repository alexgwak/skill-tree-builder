import { useReactFlow, useStoreApi } from '@xyflow/react';
import { useCallback } from 'react';
import type { Position, SkillId } from '../../domain/types';
import {
  centerIn,
  fitInArea,
  type Insets,
  keepCenter,
  NO_INSETS,
  panToInclude,
  type Rect,
  visibleArea,
} from './viewport';

/** How long panning to a skill takes, unless the user prefers reduced motion. */
const PAN_DURATION_MS = 300;

/** How many animation frames to wait for a new node to be measured and shown. */
const MAX_FRAMES = 30;

/** How far inside the visible area's edges `keepSkillInView` brings a skill, in pixels. */
const VIEW_MARGIN = 16;

/** The room `fitSkills` leaves around the skills, inside the visible area, in pixels. */
const FIT_SPACE = 32;

/**
 * Whether each canvas's view is still as the last fit left it: the tree in the middle, as
 * large as it fits. Kept per React Flow store, so every user of the hook below shares it.
 * It becomes true on a fit, and false when anything else moves the view.
 */
const fittedViews = new WeakMap<object, boolean>();

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function findNodeElement(id: SkillId): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>('.react-flow__node')].find(
    (element) => element.dataset.id === id,
  );
}

/**
 * Moving around the canvas from outside it. Must be used inside a `ReactFlowProvider`.
 *
 * `insets` says how much of each edge of the canvas is covered, such as by the panels that
 * float over it. Everything here works in the part that is left, the visible area:
 *
 * - `getViewCenter()`: the point in the middle of what the user is looking at.
 * - `revealSkill(id)`: pans the view to put a skill in the middle, and moves keyboard focus
 *   to it. A node that was just added isn't shown until React Flow has measured it, so this
 *   waits for it for a few frames.
 * - `fitSkills(ids, animate)`: pans and zooms so the given skills fill the view, never
 *   past 100%.
 * - `keepSkillInView(id)`: pans the least it can to show a skill whole, if it isn't. Focus
 *   stays where it is.
 * - `adjustToResize(previousArea, ids)`: follows a change in the visible area's size, such
 *   as the window being resized. A view that is still fitted is fitted again to `ids`, so
 *   the tree stays in the middle and as large as it fits. A view the user has moved keeps
 *   its zoom, and keeps what was in the middle of it in the middle.
 * - `markViewMoved()`: the user moved the view, so it no longer counts as fitted.
 */
export function useCanvasNavigation(insets: Insets = NO_INSETS) {
  const {
    screenToFlowPosition,
    getZoom,
    getInternalNode,
    getNodesBounds,
    getViewport,
    setViewport,
  } = useReactFlow();
  const store = useStoreApi();

  /** The visible area, in screen pixels from the canvas's top left corner. */
  const getVisibleArea = useCallback(() => {
    const { width, height } = store.getState();
    return visibleArea({ width, height }, insets);
  }, [store, insets]);

  const getViewCenter = useCallback((): Position => {
    const bounds = store.getState().domNode?.getBoundingClientRect();
    if (!bounds) {
      return { x: 0, y: 0 };
    }
    const area = visibleArea(bounds, insets);
    return screenToFlowPosition({
      x: bounds.left + area.x + area.width / 2,
      y: bounds.top + area.y + area.height / 2,
    });
  }, [store, insets, screenToFlowPosition]);

  const revealSkill = useCallback(
    (id: SkillId) => {
      let frames = 0;
      const attempt = () => {
        const element = findNodeElement(id);
        const node = getInternalNode(id);
        const width = node?.measured.width;
        const height = node?.measured.height;
        if (
          element &&
          node &&
          width &&
          height &&
          getComputedStyle(element).visibility !== 'hidden'
        ) {
          const { x, y } = node.internals.positionAbsolute;
          const center = { x: x + width / 2, y: y + height / 2 };
          fittedViews.set(store, false);
          void setViewport(centerIn(center, getVisibleArea(), getZoom()), {
            duration: prefersReducedMotion() ? 0 : PAN_DURATION_MS,
          });
          element.focus({ preventScroll: true });
        } else if (frames++ < MAX_FRAMES) {
          requestAnimationFrame(attempt);
        }
      };
      requestAnimationFrame(attempt);
    },
    [store, getInternalNode, setViewport, getVisibleArea, getZoom],
  );

  const fitSkills = useCallback(
    (ids: SkillId[], animate = true) => {
      if (ids.length === 0) {
        return;
      }
      const { minZoom } = store.getState();
      const next = fitInArea(getNodesBounds(ids), getVisibleArea(), {
        space: FIT_SPACE,
        minZoom,
        maxZoom: 1,
      });
      fittedViews.set(store, true);
      void setViewport(next, {
        duration: animate && !prefersReducedMotion() ? PAN_DURATION_MS : 0,
      });
    },
    [store, getNodesBounds, getVisibleArea, setViewport],
  );

  const markViewMoved = useCallback(() => {
    fittedViews.set(store, false);
  }, [store]);

  const adjustToResize = useCallback(
    (previousArea: Rect, ids: SkillId[]) => {
      if (fittedViews.get(store)) {
        fitSkills(ids, false);
        return;
      }
      // No animation: this runs on every step of a window being dragged wider.
      void setViewport(keepCenter(getViewport(), previousArea, getVisibleArea()));
    },
    [store, fitSkills, getViewport, getVisibleArea, setViewport],
  );

  const keepSkillInView = useCallback(
    (id: SkillId) => {
      const node = getInternalNode(id);
      const area = getVisibleArea();
      const nodeWidth = node?.measured.width;
      const nodeHeight = node?.measured.height;
      if (!node || !nodeWidth || !nodeHeight || !area.width || !area.height) {
        return;
      }
      const next = panToInclude(
        { ...node.internals.positionAbsolute, width: nodeWidth, height: nodeHeight },
        getViewport(),
        area,
        VIEW_MARGIN,
      );
      if (next) {
        fittedViews.set(store, false);
        void setViewport(next, { duration: prefersReducedMotion() ? 0 : PAN_DURATION_MS });
      }
    },
    [store, getInternalNode, getVisibleArea, getViewport, setViewport],
  );

  return {
    getViewCenter,
    revealSkill,
    fitSkills,
    keepSkillInView,
    adjustToResize,
    markViewMoved,
  };
}
