import { describe, expect, it } from 'vitest';
import { DEMO_TREE } from './demoTree';
import { getPrerequisiteIds, getStatuses } from './graph';
import { snapToGrid } from './grid';
import { parseTree } from './persistence';

describe('the demo tree', () => {
  it('is a valid tree: loading it changes and repairs nothing', () => {
    // Through JSON, as it would be once saved.
    const loaded = parseTree(JSON.parse(JSON.stringify(DEMO_TREE)));
    expect(loaded).toEqual({ tree: DEMO_TREE, repaired: false });
  });

  it('shows every status as soon as it opens', () => {
    const statuses = new Set(Object.values(getStatuses(DEMO_TREE)));
    expect(statuses).toEqual(new Set(['unlocked', 'available', 'locked']));
  });

  it('has skills where two paths meet, each needing both', () => {
    const converging = Object.keys(DEMO_TREE.skills).filter(
      (id) => getPrerequisiteIds(DEMO_TREE, id).length === 2,
    );
    expect(converging).toEqual(['backend-apis', 'full-stack-app', 'ship-a-product']);
  });

  it('describes every skill, and gives it a cost', () => {
    for (const skill of Object.values(DEMO_TREE.skills)) {
      expect(skill.description).toBeTruthy();
      expect(skill.cost).toBeGreaterThan(0);
    }
  });

  it('keeps every skill on the grid, and no two in the same place', () => {
    const positions = Object.values(DEMO_TREE.skills).map((skill) => skill.position);
    for (const position of positions) {
      expect(snapToGrid(position)).toEqual(position);
    }
    expect(new Set(positions.map(({ x, y }) => `${x},${y}`)).size).toBe(positions.length);
  });
});
