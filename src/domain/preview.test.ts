import { describe, expect, it } from 'vitest';
import { buildTree } from '../test/treeBuilders';
import { getPreview, intentKey } from './preview';

//   b
//  ↗ ↘
// a   d → e
//  ↘ ↗
//   c
const spec = {
  skills: ['a', 'b', 'c', 'd', 'e'],
  edges: [
    ['a', 'b'],
    ['a', 'c'],
    ['b', 'd'],
    ['c', 'd'],
    ['d', 'e'],
  ] satisfies [string, string][],
};

describe('getPreview', () => {
  it('shows nothing without an intent', () => {
    expect(getPreview(buildTree(spec), null)).toEqual({ nodes: {}, edges: {} });
  });

  it('shows the re-lock chain for an unlocked skill', () => {
    const tree = buildTree({ ...spec, unlocked: ['a', 'b', 'c', 'd'] });
    expect(getPreview(tree, { type: 'activate', id: 'b' })).toEqual({
      nodes: { b: 'relock', d: 'relock' },
      edges: { 'b->d': 'relock' },
    });
  });

  it('shows the skills an available skill would make available', () => {
    const tree = buildTree({ ...spec, unlocked: ['a', 'c'] });
    expect(getPreview(tree, { type: 'activate', id: 'b' })).toEqual({
      nodes: { d: 'gain' },
      edges: { 'b->d': 'highlight' },
    });
  });

  it('shows every skill a locked skill still needs, and the paths down to it', () => {
    const tree = buildTree({ ...spec, unlocked: ['a', 'c'] });
    expect(getPreview(tree, { type: 'activate', id: 'e' })).toEqual({
      nodes: { d: 'needed', b: 'needed' },
      edges: { 'b->d': 'highlight', 'd->e': 'highlight' },
    });
  });

  it('shows a skill and its connections for a delete', () => {
    expect(getPreview(buildTree(spec), { type: 'delete', id: 'b' })).toEqual({
      nodes: { b: 'remove' },
      edges: { 'a->b': 'remove', 'b->d': 'remove' },
    });
  });

  it('shows the re-lock a new prerequisite would cause', () => {
    // Without d → e, e stands alone and isn't unlocked. Making it a prerequisite of the
    // unlocked b would re-lock b and d.
    const tree = buildTree({
      ...spec,
      edges: spec.edges.filter(([source]) => source !== 'd'),
      unlocked: ['a', 'b', 'c', 'd'],
    });
    expect(getPreview(tree, { type: 'connect', source: 'e', target: 'b' })).toEqual({
      nodes: { b: 'relock', d: 'relock' },
      edges: { 'b->d': 'relock' },
    });
  });

  it('shows nothing for a connection that would be refused', () => {
    // e depends on b through d, so e → b would close a loop.
    const tree = buildTree({ ...spec, unlocked: ['a', 'b', 'c', 'd'] });
    expect(getPreview(tree, { type: 'connect', source: 'e', target: 'b' })).toEqual({
      nodes: {},
      edges: {},
    });
  });

  it('shows nothing for a connection that changes no status', () => {
    const tree = buildTree({ ...spec, unlocked: ['a', 'b'] });
    // The source is unlocked, so the target stays as it is.
    expect(getPreview(tree, { type: 'connect', source: 'b', target: 'c' })).toEqual({
      nodes: {},
      edges: {},
    });
  });

  it('shows nothing for unknown skills', () => {
    const tree = buildTree(spec);
    expect(getPreview(tree, { type: 'activate', id: 'missing' })).toEqual({ nodes: {}, edges: {} });
    expect(getPreview(tree, { type: 'delete', id: 'missing' })).toEqual({ nodes: {}, edges: {} });
  });
});

describe('intentKey', () => {
  it('tells intents apart', () => {
    const keys = [
      intentKey({ type: 'activate', id: 'a' }),
      intentKey({ type: 'delete', id: 'a' }),
      intentKey({ type: 'connect', source: 'a', target: 'b' }),
      intentKey({ type: 'connect', source: 'b', target: 'a' }),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });
});
