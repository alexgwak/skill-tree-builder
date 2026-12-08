import { MarkerType } from '@xyflow/react';
import { describe, expect, it } from 'vitest';
import { getStatuses } from '../../domain/graph';
import { EFFECT_STAGGER_MS } from '../../feedback/effects';
import { NO_ACTIVE_EFFECTS } from '../../feedback/FeedbackContext';
import { buildTree } from '../../test/treeBuilders';
import { toFlowEdges, toFlowNodes } from './flowElements';

// a → b → c, with a unlocked.
const tree = buildTree({
  skills: ['a', 'b', 'c'],
  edges: [
    ['a', 'b'],
    ['b', 'c'],
  ],
  unlocked: ['a'],
});

const view = {
  statuses: getStatuses(tree),
  sizes: { a: { width: 120, height: 40 } },
  selectedId: 'b',
  preview: { nodes: {}, edges: {} },
  describedBy: (id: string) => `about-${id}`,
  effects: NO_ACTIVE_EFFECTS,
};

describe('toFlowNodes', () => {
  it('turns each skill into a skill node with its status and position', () => {
    expect(
      toFlowNodes(tree, view).map(({ id, type, data, position }) => ({ id, type, data, position })),
    ).toEqual([
      { id: 'a', type: 'skill', data: { name: 'a', status: 'unlocked' }, position: { x: 0, y: 0 } },
      {
        id: 'b',
        type: 'skill',
        data: { name: 'b', status: 'available' },
        position: { x: 200, y: 0 },
      },
      { id: 'c', type: 'skill', data: { name: 'c', status: 'locked' }, position: { x: 400, y: 0 } },
    ]);
  });

  it('names each node with its skill and status, for screen readers', () => {
    expect(toFlowNodes(tree, view).map((node) => node.ariaLabel)).toEqual([
      'a, Unlocked',
      'b, Available',
      'c, Locked',
    ]);
  });

  it('calls each node a skill, described by its own description', () => {
    const [a] = toFlowNodes(tree, view);
    expect(a?.domAttributes).toEqual({
      'aria-roledescription': 'skill',
      'aria-describedby': 'about-a',
    });
  });

  it('marks skills that are part of a preview', () => {
    const [a, b] = toFlowNodes(tree, { ...view, preview: { nodes: { a: 'relock' }, edges: {} } });
    expect(a?.data.preview).toBe('relock');
    expect(b?.data.preview).toBeUndefined();
  });

  it('marks skills playing an effect, delayed by their place in the chain', () => {
    const [a, b, c] = toFlowNodes(tree, {
      ...view,
      effects: {
        nodes: {
          a: { effect: 'relocked', order: 0, key: 7 },
          b: { effect: 'relocked', order: 2, key: 7 },
        },
        edges: {},
      },
    });
    expect(a?.data.effect).toEqual({ name: 'relocked', delayMs: 0, key: 7 });
    expect(b?.data.effect).toEqual({ name: 'relocked', delayMs: 2 * EFFECT_STAGGER_MS, key: 7 });
    expect(c?.data.effect).toBeUndefined();
  });

  it('puts back measured sizes and selection', () => {
    const [a, b] = toFlowNodes(tree, view);
    expect(a?.measured).toEqual({ width: 120, height: 40 });
    expect(a?.selected).toBe(false);
    expect(b?.measured).toBeUndefined();
    expect(b?.selected).toBe(true);
  });
});

describe('toFlowEdges', () => {
  const colors = {
    default: '#111111',
    unlocked: '#222222',
    relock: '#333333',
    remove: '#444444',
    highlight: '#555555',
  };
  const noPreview = { nodes: {}, edges: {} };

  it('turns each prerequisite into a skill edge from prerequisite to dependent', () => {
    expect(
      toFlowEdges(tree, colors, noPreview, NO_ACTIVE_EFFECTS).map(
        ({ id, type, source, target }) => ({
          id,
          type,
          source,
          target,
        }),
      ),
    ).toEqual([
      { id: 'a->b', type: 'skill', source: 'a', target: 'b' },
      { id: 'b->c', type: 'skill', source: 'b', target: 'c' },
    ]);
  });

  it('marks edges whose prerequisite is unlocked, with a matching arrow', () => {
    const [fromUnlocked, fromLocked] = toFlowEdges(tree, colors, noPreview, NO_ACTIVE_EFFECTS);
    expect(fromUnlocked?.data).toEqual({ state: 'unlocked' });
    expect(fromUnlocked?.markerEnd).toEqual({ type: MarkerType.ArrowClosed, color: '#222222' });
    expect(fromLocked?.data).toEqual({ state: 'default' });
    expect(fromLocked?.markerEnd).toEqual({ type: MarkerType.ArrowClosed, color: '#111111' });
  });

  it('marks edges that are part of a preview, with an arrow in the preview color', () => {
    const [ab, bc] = toFlowEdges(
      tree,
      colors,
      { nodes: {}, edges: { 'a->b': 'remove' } },
      NO_ACTIVE_EFFECTS,
    );
    expect(ab?.data).toEqual({ state: 'unlocked', preview: 'remove' });
    expect(ab?.markerEnd).toEqual({ type: MarkerType.ArrowClosed, color: '#444444' });
    expect(bc?.data?.preview).toBeUndefined();
  });

  it('marks edges that are playing an effect', () => {
    const [ab] = toFlowEdges(tree, colors, noPreview, {
      nodes: {},
      edges: { 'a->b': { effect: 'pulse', key: 4 } },
    });
    expect(ab?.data?.effect).toEqual({ effect: 'pulse', key: 4 });
  });

  it('keeps edges out of selection and keyboard focus', () => {
    for (const edge of toFlowEdges(tree, colors, noPreview, NO_ACTIVE_EFFECTS)) {
      expect(edge.selectable).toBe(false);
      expect(edge.focusable).toBe(false);
    }
  });
});
