import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';
import { themeNames, themes } from './themes';
import type { ColorTokens } from './tokens';

/** WCAG 2.2 AA minimums. */
const TEXT = 4.5;
const NON_TEXT = 3;

type ColorName = keyof ColorTokens;

/**
 * Every pair of colors that appears together, and the contrast it needs: a foreground
 * color, the backgrounds it is drawn on, and the minimum ratio.
 */
const requirements: [foreground: ColorName, backgrounds: ColorName[], minimum: number][] = [
  // Text
  ['text', ['surface', 'surfaceRaised', 'field', 'canvas'], TEXT],
  ['textMuted', ['surface', 'surfaceRaised', 'field', 'canvas'], TEXT],
  ['danger', ['surface', 'surfaceRaised'], TEXT],
  ['accentText', ['accent'], TEXT],
  ['tooltipText', ['tooltipBg'], TEXT],
  ['nodeLockedText', ['nodeLockedBg'], TEXT],
  ['nodeAvailableText', ['nodeAvailableBg'], TEXT],
  ['nodeUnlockedText', ['nodeUnlockedBg'], TEXT],
  ['nodeDimmedText', ['nodeDimmedBg'], TEXT],
  ['nodeLockedDescription', ['nodeLockedBg'], TEXT],
  ['nodeAvailableDescription', ['nodeAvailableBg'], TEXT],
  ['nodeUnlockedDescription', ['nodeUnlockedBg'], TEXT],

  // Controls and focus
  ['border', ['surface', 'surfaceRaised', 'field'], NON_TEXT],
  ['accent', ['surface', 'surfaceRaised'], NON_TEXT],
  ['focusRing', ['surface', 'surfaceRaised', 'canvas'], NON_TEXT],

  // Nodes: each border must stand out from the canvas
  ['nodeLockedBorder', ['canvas'], NON_TEXT],
  ['nodeAvailableBorder', ['canvas'], NON_TEXT],
  ['nodeUnlockedBorder', ['canvas'], NON_TEXT],
  ['nodeDimmedBorder', ['canvas'], NON_TEXT],
  ['searchMatch', ['canvas'], NON_TEXT],

  // Edges, including highlights, previews and dimmed edges
  ['edge', ['canvas'], NON_TEXT],
  ['edgeUnlocked', ['canvas'], NON_TEXT],
  ['edgeHighlight', ['canvas'], NON_TEXT],
  ['edgeDimmed', ['canvas'], NON_TEXT],
  ['previewRelock', ['canvas'], NON_TEXT],
  ['previewRemove', ['canvas'], NON_TEXT],

  // Preview badges: the icon on its round background
  ['previewRelock', ['surfaceRaised'], NON_TEXT],
  ['previewRemove', ['surfaceRaised'], NON_TEXT],
  ['edgeHighlight', ['surfaceRaised'], NON_TEXT],
];

const cases = themeNames.flatMap((theme) =>
  requirements.flatMap(([foreground, backgrounds, minimum]) =>
    backgrounds.map((background) => ({ theme, foreground, background, minimum })),
  ),
);

describe('theme contrast (WCAG 2.2 AA)', () => {
  it.each(cases)(
    '$theme: $foreground on $background is at least $minimum:1',
    ({ theme, foreground, background, minimum }) => {
      const colors = themes[theme].color;
      expect(contrastRatio(colors[foreground], colors[background])).toBeGreaterThanOrEqual(minimum);
    },
  );
});

describe('themes', () => {
  it('only use #rrggbb colors, so every color can be checked', () => {
    for (const theme of themeNames) {
      for (const value of Object.values(themes[theme].color)) {
        expect(value).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });
});
