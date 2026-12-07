import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildTree } from '../test/treeBuilders';
import { loadTree, parseTree, saveTree, TREE_KEY } from './persistence';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

// a → b → c, with a and b unlocked.
const tree = buildTree({
  skills: ['a', 'b', 'c'],
  edges: [
    ['a', 'b'],
    ['b', 'c'],
  ],
  unlocked: ['a', 'b'],
});

/** A JSON copy of `tree` that a test can change freely. */
function savedCopy(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(tree)) as Record<string, unknown>;
}

describe('saveTree and loadTree', () => {
  it('round-trips a tree', () => {
    expect(saveTree(tree)).toBe(true);
    expect(loadTree()).toEqual({ status: 'loaded', tree, repaired: false });
  });

  it('reports when nothing is saved', () => {
    expect(loadTree()).toEqual({ status: 'empty' });
  });

  it('reports data that is not JSON as invalid', () => {
    localStorage.setItem(TREE_KEY, '{not json');
    expect(loadTree()).toEqual({ status: 'invalid' });
  });

  it('reports JSON that is not a tree as invalid', () => {
    localStorage.setItem(TREE_KEY, JSON.stringify({ version: 1 }));
    expect(loadTree()).toEqual({ status: 'invalid' });
  });

  it('reports blocked storage as invalid', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    expect(loadTree()).toEqual({ status: 'invalid' });
  });

  it('returns false when storage is full', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(saveTree(tree)).toBe(false);
  });
});

describe('parseTree', () => {
  it('keeps optional fields and drops unknown ones', () => {
    const data = savedCopy();
    data.skills = {
      a: {
        id: 'a',
        name: 'Skill A',
        description: 'First skill',
        cost: 2,
        position: { x: 1, y: 2 },
        unlocked: false,
        color: 'red',
      },
    };
    data.prerequisites = [];
    data.extra = true;

    expect(parseTree(data)).toEqual({
      tree: {
        version: 1,
        skills: {
          a: {
            id: 'a',
            name: 'Skill A',
            description: 'First skill',
            cost: 2,
            position: { x: 1, y: 2 },
            unlocked: false,
          },
        },
        prerequisites: [],
      },
      repaired: false,
    });
  });

  it('rebuilds edge ids from their endpoints', () => {
    const data = savedCopy();
    data.prerequisites = [{ id: 'wrong', source: 'a', target: 'b' }];
    expect(parseTree(data)?.tree.prerequisites).toEqual([{ id: 'a->b', source: 'a', target: 'b' }]);
  });

  it.each([
    ['not an object', 'tree'],
    ['an unknown version', { ...savedCopy(), version: 2 }],
    ['skills that are not an object', { ...savedCopy(), skills: [] }],
    ['prerequisites that are not a list', { ...savedCopy(), prerequisites: {} }],
    ['a skill stored under another id', { ...savedCopy(), skills: { x: tree.skills.a } }],
    ['a skill without a name', { ...savedCopy(), skills: { a: { ...tree.skills.a, name: 1 } } }],
    [
      'a skill with a bad position',
      { ...savedCopy(), skills: { a: { ...tree.skills.a, position: { x: 'left', y: 0 } } } },
    ],
    [
      'a skill with a non-numeric cost',
      { ...savedCopy(), skills: { a: { ...tree.skills.a, cost: Infinity } } },
    ],
    [
      'a skill with a non-text description',
      { ...savedCopy(), skills: { a: { ...tree.skills.a, description: 5 } } },
    ],
    ['an edge without endpoints', { ...savedCopy(), prerequisites: [{ source: 'a' }] }],
  ])('rejects %s', (_case, data) => {
    expect(parseTree(data)).toBeNull();
  });

  it('drops invalid edges and reports the repair', () => {
    const data = savedCopy();
    data.prerequisites = [
      { source: 'a', target: 'b' },
      { source: 'a', target: 'b' }, // duplicate
      { source: 'b', target: 'a' }, // closes a cycle
      { source: 'c', target: 'c' }, // self-loop
      { source: 'a', target: 'missing' },
    ];

    const result = parseTree(data);
    expect(result?.tree.prerequisites.map((edge) => edge.id)).toEqual(['a->b']);
    expect(result?.repaired).toBe(true);
  });

  it('re-locks skills whose prerequisites are not unlocked and reports the repair', () => {
    const data = savedCopy();
    data.skills = { ...tree.skills, a: { ...tree.skills.a, unlocked: false } };

    const result = parseTree(data);
    expect(Object.values(result!.tree.skills).filter((skill) => skill.unlocked)).toEqual([]);
    expect(result?.repaired).toBe(true);
  });
});
