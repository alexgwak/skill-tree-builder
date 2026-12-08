import { describe, expect, it } from 'vitest';
import { inReadingOrder, ROW_TOLERANCE } from './readingOrder';

const at = (id: string, x: number, y: number) => ({ id, position: { x, y } });
const ids = (skills: { id: string }[]) => skills.map((skill) => skill.id);

describe('inReadingOrder', () => {
  it('orders skills top to bottom, then left to right', () => {
    const skills = [at('d', 200, 200), at('b', 200, 0), at('c', 0, 200), at('a', 0, 0)];
    expect(ids(inReadingOrder(skills))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('reads skills that are nearly level as one row', () => {
    // b sits a little higher than a, but beside it.
    const skills = [at('a', 0, 100), at('b', 200, 100 - ROW_TOLERANCE), at('c', 0, 200)];
    expect(ids(inReadingOrder(skills))).toEqual(['a', 'b', 'c']);
  });

  it('starts a new row once a skill is further down than the tolerance', () => {
    const skills = [at('b', 0, ROW_TOLERANCE + 1), at('a', 200, 0)];
    expect(ids(inReadingOrder(skills))).toEqual(['a', 'b']);
  });

  it('leaves the list it was given alone', () => {
    const skills = [at('b', 200, 0), at('a', 0, 0)];
    inReadingOrder(skills);
    expect(ids(skills)).toEqual(['b', 'a']);
  });
});
