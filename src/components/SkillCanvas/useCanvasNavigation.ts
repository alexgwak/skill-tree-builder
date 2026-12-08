import { useReactFlow, useStoreApi } from '@xyflow/react';
import { useCallback } from 'react';
import type { Position, SkillId } from '../../domain/types';
import { panToInclude } from './viewport';

/** How long panning to a skill takes, unless the user prefers reduced motion. */
const PAN_DURATION_MS = 300;

/** How many animation frames to wait for a new node to be measured and shown. */
const MAX_FRAMES = 30;

/** How far inside the canvas's edges `keepSkillInView` brings a skill, in pixels. */
const VIEW_MARGIN = 16;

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
 * - `getViewCenter()`: the point in the middle of what the user is looking at.
 * - `revealSkill(id)`: pans the view to a skill and moves keyboard focus to it. A node
 *   that was just added isn't shown until React Flow has measured it, so this waits for it
 *   for a few frames.
 * - `fitSkills(ids)`: pans and zooms so the given skills fill the view, never past 100%.
 * - `keepSkillInView(id)`: pans the least it can to show a skill whole, if it isn't. Focus
 *   stays where it is.
 */
export function useCanvasNavigation() {
  const {
    screenToFlowPosition,
    setCenter,
    getZoom,
    getInternalNode,
    fitView,
    getViewport,
    setViewport,
  } = useReactFlow();
  const store = useStoreApi();

  const getViewCenter = useCallback((): Position => {
    const bounds = store.getState().domNode?.getBoundingClientRect();
    if (!bounds) {
      return { x: 0, y: 0 };
    }
    return screenToFlowPosition({
      x: bounds.left + bounds.width / 2,
      y: bounds.top + bounds.height / 2,
    });
  }, [store, screenToFlowPosition]);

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
          void setCenter(x + width / 2, y + height / 2, {
            zoom: getZoom(),
            duration: prefersReducedMotion() ? 0 : PAN_DURATION_MS,
          });
          element.focus({ preventScroll: true });
        } else if (frames++ < MAX_FRAMES) {
          requestAnimationFrame(attempt);
        }
      };
      requestAnimationFrame(attempt);
    },
    [getInternalNode, setCenter, getZoom],
  );

  const fitSkills = useCallback(
    (ids: SkillId[]) => {
      if (ids.length > 0) {
        void fitView({
          nodes: ids.map((id) => ({ id })),
          maxZoom: 1,
          duration: prefersReducedMotion() ? 0 : PAN_DURATION_MS,
        });
      }
    },
    [fitView],
  );

  const keepSkillInView = useCallback(
    (id: SkillId) => {
      const node = getInternalNode(id);
      const { width, height } = store.getState();
      const nodeWidth = node?.measured.width;
      const nodeHeight = node?.measured.height;
      if (!node || !nodeWidth || !nodeHeight || !width || !height) {
        return;
      }
      const next = panToInclude(
        { ...node.internals.positionAbsolute, width: nodeWidth, height: nodeHeight },
        getViewport(),
        { width, height },
        VIEW_MARGIN,
      );
      if (next) {
        void setViewport(next, { duration: prefersReducedMotion() ? 0 : PAN_DURATION_MS });
      }
    },
    [getInternalNode, store, getViewport, setViewport],
  );

  return { getViewCenter, revealSkill, fitSkills, keepSkillInView };
}
