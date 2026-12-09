import { describe, expect, it } from 'vitest';
import { snapToGrid } from '../../domain/grid';
import { createEmptyTree, type TreeState } from '../../domain/types';
import { buildTree } from '../../test/treeBuilders';
import { NODE_SIZE, placeNewSkill } from './placement';

/** A tree with skills at the given positions. */
function treeAt(positions: Record<string, { x: number; y: number }>): TreeState {
  const tree = buildTree({ skills: Object.keys(positions) });
  return {
    ...tree,
    skills: Object.fromEntries(
      Object.entries(tree.skills).map(([id, skill]) => [
        id,
        { ...skill, position: positions[id]! },
      ]),
    ),
  };
}

describe('placeNewSkill', () => {
  it('centres a skill without prerequisites in the view', () => {
    // The skill's middle would be at (500, 300), so its corner at (412, 274): the nearest
    // grid point to that.
    expect(placeNewSkill(createEmptyTree(), [], { x: 500, y: 300 })).toEqual({ x: 420, y: 280 });
  });

  it('puts a skill one row below its prerequisites, centred under them', () => {
    const tree = treeAt({ a: { x: 0, y: 0 }, b: { x: 400, y: 100 } });
    expect(placeNewSkill(tree, ['a', 'b'], { x: 0, y: 0 })).toEqual({ x: 200, y: 260 });
  });

  it('moves to the nearest free spot, preferring the same row', () => {
    const tree = treeAt({ a: { x: 0, y: 0 } });
    const center = { x: NODE_SIZE.width / 2, y: NODE_SIZE.height / 2 };
    expect(placeNewSkill(tree, [], center)).toEqual({ x: NODE_SIZE.width + 44, y: 0 });
  });

  it('never overlaps existing skills, even when adding many in one spot', () => {
    let tree: TreeState = createEmptyTree();
    for (let index = 0; index < 20; index++) {
      const position = placeNewSkill(tree, [], { x: 0, y: 0 });
      tree = treeAt({
        ...Object.fromEntries(Object.values(tree.skills).map((s) => [s.id, s.position])),
        [`s${index}`]: position,
      });
    }
    const positions = Object.values(tree.skills).map((skill) => skill.position);
    for (const [index, a] of positions.entries()) {
      for (const b of positions.slice(index + 1)) {
        const apart =
          Math.abs(a.x - b.x) >= NODE_SIZE.width || Math.abs(a.y - b.y) >= NODE_SIZE.height;
        expect(apart).toBe(true);
      }
    }
  });

  it('always puts a skill on the grid', () => {
    const tree = treeAt({ a: { x: 13, y: 7 }, b: { x: 407, y: 93 } });
    for (const position of [
      placeNewSkill(tree, [], { x: 333, y: 111 }),
      placeNewSkill(tree, ['a', 'b'], { x: 0, y: 0 }),
      placeNewSkill(tree, ['a'], { x: 0, y: 0 }),
    ]) {
      expect(snapToGrid(position)).toEqual(position);
    }
  });

  it('ignores unknown prerequisites', () => {
    expect(placeNewSkill(createEmptyTree(), ['missing'], { x: 100, y: 100 })).toEqual({
      x: 20,
      y: 80,
    });
  });
});
