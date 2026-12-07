import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for a color on itself', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrastRatio('#6b7280', '#6b7280')).toBe(1);
  });

  it('gives the same ratio in either order', () => {
    expect(contrastRatio('#ffffff', '#15803d')).toBe(contrastRatio('#15803d', '#ffffff'));
  });

  it('matches known values', () => {
    // #767676 is the lightest gray that passes AA for text on white.
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
    expect(contrastRatio('#777777', '#ffffff')).toBeLessThan(4.5);
  });

  it('accepts upper-case hex', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21);
  });

  it('rejects colors that are not #rrggbb', () => {
    expect(() => contrastRatio('#fff', '#000000')).toThrow('Expected a #rrggbb color, got "#fff"');
    expect(() => contrastRatio('red', '#000000')).toThrow();
  });
});
