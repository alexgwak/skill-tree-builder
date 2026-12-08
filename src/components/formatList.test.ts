import { describe, expect, it } from 'vitest';
import { buildTree } from '../test/treeBuilders';
import { formatList, formatSkillNames } from './formatList';

describe('formatList', () => {
  it.each([
    [[], ''],
    [['a'], 'a'],
    [['a', 'b'], 'a and b'],
    [['a', 'b', 'c'], 'a, b, and c'],
  ])('joins %j as "%s"', (items, expected) => {
    expect(formatList(items)).toBe(expected);
  });
});

describe('formatSkillNames', () => {
  const tree = buildTree({ skills: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] });

  it('names the skills', () => {
    expect(formatSkillNames(tree, ['a', 'b'])).toBe('a and b');
  });

  it('names the first five skills and counts the rest', () => {
    expect(formatSkillNames(tree, ['a', 'b', 'c', 'd', 'e', 'f', 'g'])).toBe(
      'a, b, c, d, e, and 2 more',
    );
  });
});
