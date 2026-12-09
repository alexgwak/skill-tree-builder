/**
 * Design tokens, in three levels:
 *
 * 1. Primitives (`palette`): raw values with no meaning attached. Only themes use them.
 * 2. Meanings (`ColorTokens`): what a color is for. Components and styles use only these,
 *    so a theme can change every color without touching a component.
 * 3. Shape, shadow, font, motion and sound: the rest of what a skin can change.
 *
 * Layout and spacing are structure, not skin, so they live in the base styles instead.
 */

export const palette = {
  white: '#ffffff',
  /** Slightly cool grays, for the light theme. */
  gray: {
    50: '#f9fafb',
    100: '#f3f4f6',
    200: '#e5e7eb',
    /** The lightest gray with 3:1 contrast against white and gray 50: for field outlines. */
    450: '#878e9b',
    500: '#6b7280',
    /** The lightest gray with 4.5:1 contrast against gray 200: for small text on it. */
    550: '#5d6673',
    600: '#4b5563',
    700: '#374151',
    900: '#111827',
  },
  /** True grays with no tint, for the dark theme's near-black surfaces. */
  neutral: {
    50: '#fafafa',
    300: '#d4d4d4',
    400: '#a3a3a3',
    /** The darkest gray with 4.5:1 contrast against neutral 800: for small text on it. */
    450: '#8e8e8e',
    500: '#737373',
    800: '#262626',
    900: '#171717',
    950: '#0a0a0a',
  },
  green: {
    /** White, as far towards green 800 as small text on it can go and keep 4.5:1. */
    200: '#c2d7ca',
    400: '#4ade80',
    700: '#15803d',
    800: '#166534',
    900: '#14532d',
  },
  amber: { 400: '#fbbf24', 700: '#b45309' },
  red: { 400: '#f87171', 700: '#b91c1c' },
  blue: { 400: '#60a5fa', 600: '#2563eb' },
  violet: { 400: '#a78bfa', 600: '#7c3aed' },
} as const;

/** Every color a theme must define. Colors are `#rrggbb`, so contrast can be checked. */
export interface ColorTokens {
  /** Page background. */
  surface: string;
  /** Toolbar, panels and dialogs. */
  surfaceRaised: string;
  /**
   * Fields and other insets on a raised surface, and controls on one while the pointer is
   * over them: a small step away from `surfaceRaised`, towards the text color.
   */
  field: string;
  /** Background of the skill tree canvas. */
  canvas: string;
  text: string;
  textMuted: string;
  /**
   * The outline of a field, which is what shows where to type: as quiet as it can be while
   * keeping the 3:1 contrast WCAG asks of it, against the field and the surface around it.
   */
  border: string;
  /**
   * The outline of a button, which its label already identifies: quieter still, so buttons
   * blend into the surface they are on.
   */
  borderSubtle: string;
  /** Decorative separators that carry no information. */
  divider: string;
  /** Primary buttons. */
  accent: string;
  /** Text on `accent`. */
  accentText: string;
  focusRing: string;
  danger: string;
  /** Tooltips: the reverse of the surfaces, so they stand out from them. */
  tooltipBg: string;
  tooltipText: string;

  nodeLockedBg: string;
  nodeLockedBorder: string;
  nodeLockedText: string;
  /**
   * A skill's description: quieter than its name, as secondary text is, and as quiet as
   * small text can be on that skill's background (4.5:1).
   */
  nodeLockedDescription: string;
  nodeAvailableBg: string;
  nodeAvailableBorder: string;
  nodeAvailableText: string;
  nodeAvailableDescription: string;
  nodeUnlockedBg: string;
  nodeUnlockedBorder: string;
  nodeUnlockedText: string;
  nodeUnlockedDescription: string;
  /** Skills faded out because they don't match the search. */
  nodeDimmedBg: string;
  nodeDimmedBorder: string;
  nodeDimmedText: string;
  /** Outline of skills that match the search. */
  searchMatch: string;

  edge: string;
  /** An edge whose source is unlocked. */
  edgeUnlocked: string;
  /** An edge on a highlighted path, such as a path to a search match. */
  edgeHighlight: string;
  edgeDimmed: string;
  /** Preview: the edge leads to a skill that the hovered action would re-lock. */
  previewRelock: string;
  /** Preview: the edge would be removed by the hovered action. */
  previewRemove: string;
}

export type SoundPack = 'synth';

export interface ThemeTokens {
  /** Tells the browser which native controls and scrollbars to use. */
  colorScheme: 'light' | 'dark';
  color: ColorTokens;
  shape: {
    /** Controls inside a surface: buttons, fields. */
    radius: string;
    /** Surfaces that float over the canvas: the toolbar, the details panel, toasts. */
    radiusLarge: string;
    borderWidth: string;
  };
  shadow: {
    /** Lifts a floating surface off the canvas. */
    floating: string;
  };
  font: {
    family: string;
  };
  motion: {
    durationFast: string;
    durationBase: string;
    easeOut: string;
    /** Scales how strong feedback effects are; 0 turns them off. */
    feedbackIntensity: number;
  };
  sound: {
    pack: SoundPack;
  };
}
