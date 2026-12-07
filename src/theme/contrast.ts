/**
 * WCAG 2 contrast ratio between two `#rrggbb` colors, from 1 (same luminance) to 21
 * (black on white). AA requires 4.5 for text and 3 for non-text UI such as borders.
 *
 * Formulas: https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio
 */
export function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (lighter! + 0.05) / (darker! + 0.05);
}

/** Relative luminance: how bright a color looks, from 0 (black) to 1 (white). */
function luminance(hex: string): number {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) {
    throw new Error(`Expected a #rrggbb color, got "${hex}"`);
  }
  const [r, g, b] = match.slice(1).map((channel) => toLinear(parseInt(channel, 16) / 255));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** Undoes the sRGB gamma curve, so channels can be weighted and added. */
function toLinear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}
