import { describe, expect, it } from 'vitest';
import { toCssVariables } from './cssVariables';
import { themes } from './themes';

describe('toCssVariables', () => {
  const variables = toCssVariables(themes.light);

  it('names each variable after its group and token, in kebab case', () => {
    expect(variables['--color-node-locked-bg']).toBe(themes.light.color.nodeLockedBg);
    expect(variables['--shape-radius']).toBe(themes.light.shape.radius);
    expect(variables['--shape-radius-large']).toBe(themes.light.shape.radiusLarge);
    expect(variables['--shadow-floating']).toBe(themes.light.shadow.floating);
    expect(variables['--font-family']).toBe(themes.light.font.family);
    expect(variables['--motion-duration-fast']).toBe(themes.light.motion.durationFast);
  });

  it('writes numbers as strings', () => {
    expect(variables['--motion-feedback-intensity']).toBe('1');
  });

  it('includes every color and leaves out sound', () => {
    const colorCount = Object.keys(themes.light.color).length;
    expect(Object.keys(variables).filter((name) => name.startsWith('--color-'))).toHaveLength(
      colorCount,
    );
    expect(Object.keys(variables).some((name) => name.startsWith('--sound-'))).toBe(false);
  });
});
