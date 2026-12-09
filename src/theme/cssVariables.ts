import type { ThemeTokens } from './tokens';

/**
 * Turns a theme into CSS custom properties, named after the token's group and name:
 * `color.nodeLockedBg` becomes `--color-node-locked-bg`, `motion.durationFast` becomes
 * `--motion-duration-fast`. Sound tokens are used by code, not CSS, so they are left out.
 */
export function toCssVariables(theme: ThemeTokens): Record<string, string> {
  const groups = {
    color: theme.color,
    shape: theme.shape,
    shadow: theme.shadow,
    font: theme.font,
    motion: theme.motion,
  };
  const variables: Record<string, string> = {};
  for (const [group, tokens] of Object.entries(groups)) {
    for (const [name, value] of Object.entries(tokens)) {
      variables[`--${group}-${toKebabCase(name)}`] = String(value);
    }
  }
  return variables;
}

function toKebabCase(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}
