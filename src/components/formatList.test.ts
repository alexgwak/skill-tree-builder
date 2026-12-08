import { describe, expect, it } from 'vitest';
import { formatList } from './formatList';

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
