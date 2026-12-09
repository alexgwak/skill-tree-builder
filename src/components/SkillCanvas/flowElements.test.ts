import { MarkerType } from '@xyflow/react';
import { describe, expect, it } from 'vitest';
import { getStatuses } from '../../domain/graph';
import { searchSkills } from '../../domain/search';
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
  search: null,
  showMatchesOnly: false,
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
      {
        id: 'c',
        type: 'skill',
        // A locked skill also says what it needs.
        data: { name: 'c', status: 'locked', requirement: 'Unlock b first.' },
        position: { x: 400, y: 0 },
      },
    ]);
  });

  it('gives each node its description and cost, for the details card', () => {
    const described = {
      ...tree,
      skills: { ...tree.skills, a: { ...tree.skills.a!, description: 'First skill', cost: 2 } },
    };
    expect(toFlowNodes(described, view)[0]?.data).toMatchObject({
      description: 'First skill',
      cost: 2,
    });
  });

  it('lists the nodes in the order they read on the canvas, which Tab follows', () => {
    // Added a, b, c, but laid out with c first, then b and a side by side below it.
    const moved = {
      ...tree,
      skills: {
        a: { ...tree.skills.a!, position: { x: 200, y: 150 } },
        b: { ...tree.skills.b!, position: { x: 0, y: 160 } },
        c: { ...tree.skills.c!, position: { x: 100, y: 0 } },
      },
    };
    expect(toFlowNodes(moved, view).map((node) => node.id)).toEqual(['c', 'b', 'a']);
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

  it('marks how each skill relates to the search', () => {
    const nodes = toFlowNodes(tree, { ...view, search: searchSkills(tree, 'b') });
    expect(nodes.map((node) => node.data.search)).toEqual(['path', 'match', 'dimmed']);
  });

  it('hides the skills a search fades out, only when showing matches only', () => {
    const search = searchSkills(tree, 'b');
    expect(toFlowNodes(tree, { ...view, search }).map((node) => node.hidden)).toEqual([
      false,
      false,
      false,
    ]);
    expect(
      toFlowNodes(tree, { ...view, search, showMatchesOnly: true }).map((node) => node.hidden),
    ).toEqual([false, false, true]);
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
    dimmed: '#666666',
  };
  const edgeView = {
    arrowColors: colors,
    preview: { nodes: {}, edges: {} },
    effects: NO_ACTIVE_EFFECTS,
    search: null,
    showMatchesOnly: false,
  };

  it('turns each prerequisite into a skill edge from prerequisite to dependent', () => {
    expect(
      toFlowEdges(tree, edgeView).map(({ id, type, source, target }) => ({
        id,
        type,
        source,
        target,
      })),
    ).toEqual([
      { id: 'a->b', type: 'skill', source: 'a', target: 'b' },
      { id: 'b->c', type: 'skill', source: 'b', target: 'c' },
    ]);
  });

  it('marks edges whose prerequisite is unlocked, with a matching arrow', () => {
    const [fromUnlocked, fromLocked] = toFlowEdges(tree, edgeView);
    expect(fromUnlocked?.data).toEqual({ state: 'unlocked' });
    expect(fromUnlocked?.markerEnd).toEqual({ type: MarkerType.ArrowClosed, color: '#222222' });
    expect(fromLocked?.data).toEqual({ state: 'default' });
    expect(fromLocked?.markerEnd).toEqual({ type: MarkerType.ArrowClosed, color: '#111111' });
  });

  it('marks edges that are part of a preview, with an arrow in the preview color', () => {
    const [ab, bc] = toFlowEdges(tree, {
      ...edgeView,
      preview: { nodes: {}, edges: { 'a->b': 'remove' } },
    });
    expect(ab?.data).toEqual({ state: 'unlocked', preview: 'remove' });
    expect(ab?.markerEnd).toEqual({ type: MarkerType.ArrowClosed, color: '#444444' });
    expect(bc?.data?.preview).toBeUndefined();
  });

  it('marks edges that are playing an effect', () => {
    const [ab] = toFlowEdges(tree, {
      ...edgeView,
      effects: { nodes: {}, edges: { 'a->b': { effect: 'pulse', key: 4 } } },
    });
    expect(ab?.data?.effect).toEqual({ effect: 'pulse', key: 4 });
  });

  it('highlights edges on a match’s path and fades the rest, arrows included', () => {
    // Searching for b: a → b is on its path; b → c is not.
    const [ab, bc] = toFlowEdges(tree, { ...edgeView, search: searchSkills(tree, 'b') });
    expect(ab?.data?.search).toBe('highlight');
    expect(ab?.markerEnd).toEqual({ type: MarkerType.ArrowClosed, color: '#555555' });
    expect(bc?.data?.search).toBe('dimmed');
    expect(bc?.markerEnd).toEqual({ type: MarkerType.ArrowClosed, color: '#666666' });
  });

  it('hides the edges a search fades out, only when showing matches only', () => {
    const search = searchSkills(tree, 'b');
    expect(
      toFlowEdges(tree, { ...edgeView, search, showMatchesOnly: true }).map((edge) => edge.hidden),
    ).toEqual([false, true]);
  });

  it('lets a preview win over the search', () => {
    const [ab] = toFlowEdges(tree, {
      ...edgeView,
      preview: { nodes: {}, edges: { 'a->b': 'remove' } },
      search: searchSkills(tree, 'c'),
    });
    expect(ab?.markerEnd).toEqual({ type: MarkerType.ArrowClosed, color: '#444444' });
  });

  it('keeps edges out of selection and keyboard focus', () => {
    for (const edge of toFlowEdges(tree, edgeView)) {
      expect(edge.selectable).toBe(false);
      expect(edge.focusable).toBe(false);
    }
  });

  it('makes connections selectable only when they can be edited, and only the selected one movable', () => {
    for (const edge of toFlowEdges(tree, edgeView)) {
      expect(edge).toMatchObject({ selectable: false, selected: false, reconnectable: false });
    }

    const [first, second] = toFlowEdges(tree, {
      ...edgeView,
      editable: true,
      selectedEdgeId: tree.prerequisites[0]!.id,
    });
    expect(first).toMatchObject({ selectable: true, selected: true, reconnectable: true });
    expect(second).toMatchObject({ selectable: true, selected: false, reconnectable: false });
    // Never in the Tab order: the skill form edits prerequisites with the keyboard.
    expect(first?.focusable).toBe(false);
  });
});
