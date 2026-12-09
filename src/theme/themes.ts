import { palette, type ThemeTokens } from './tokens';

const { white, gray, neutral, green, amber, red, blue, violet } = palette;

/** The look shared by every theme: system font, 1px borders, rounded corners. */
const base = {
  shape: { radius: '6px', radiusLarge: '12px', borderWidth: '1px' },
  font: { family: "system-ui, 'Segoe UI', Roboto, sans-serif" },
  motion: {
    durationFast: '150ms',
    durationBase: '250ms',
    easeOut: 'cubic-bezier(0.2, 0, 0, 1)',
    feedbackIntensity: 1,
  },
  sound: { pack: 'synth' },
} satisfies Omit<ThemeTokens, 'colorScheme' | 'color' | 'shadow'>;

/**
 * All themes. `satisfies` checks that each theme defines every token while keeping the
 * object's exact keys, so `ThemeName` is the list of theme names.
 */
export const themes = {
  light: {
    ...base,
    colorScheme: 'light',
    shadow: { floating: '0 1px 3px rgb(0 0 0 / 0.08), 0 8px 24px rgb(0 0 0 / 0.1)' },
    color: {
      surface: gray[50],
      surfaceRaised: white,
      field: gray[50],
      canvas: gray[100],
      text: gray[900],
      textMuted: gray[600],
      border: gray[450],
      borderSubtle: gray[200],
      divider: gray[200],
      accent: green[700],
      accentText: white,
      focusRing: blue[600],
      danger: red[700],
      tooltipBg: gray[900],
      tooltipText: white,

      nodeLockedBg: gray[200],
      nodeLockedBorder: gray[500],
      nodeLockedText: gray[700],
      nodeLockedDescription: gray[550],
      nodeAvailableBg: white,
      nodeAvailableBorder: green[700],
      nodeAvailableText: gray[900],
      nodeAvailableDescription: gray[500],
      // A step darker than the accent, so the description on it can be quieter than white
      // and still be read.
      nodeUnlockedBg: green[800],
      nodeUnlockedBorder: green[900],
      nodeUnlockedText: white,
      nodeUnlockedDescription: green[200],
      nodeDimmedBg: gray[50],
      nodeDimmedBorder: gray[500],
      nodeDimmedText: gray[600],
      searchMatch: violet[600],

      edge: gray[600],
      edgeUnlocked: green[700],
      edgeHighlight: violet[600],
      edgeDimmed: gray[500],
      previewRelock: amber[700],
      previewRemove: red[700],
    },
  },
  dark: {
    ...base,
    colorScheme: 'dark',
    // Darker than the light theme's, to show at all against a near-black canvas.
    shadow: { floating: '0 1px 3px rgb(0 0 0 / 0.5), 0 8px 24px rgb(0 0 0 / 0.6)' },
    color: {
      surface: neutral[950],
      surfaceRaised: neutral[900],
      field: neutral[800],
      canvas: neutral[950],
      text: neutral[50],
      textMuted: neutral[400],
      border: neutral[500],
      borderSubtle: neutral[800],
      divider: neutral[800],
      accent: green[400],
      accentText: neutral[950],
      focusRing: blue[400],
      danger: red[400],
      tooltipBg: neutral[50],
      tooltipText: neutral[950],

      nodeLockedBg: neutral[800],
      nodeLockedBorder: neutral[500],
      nodeLockedText: neutral[300],
      nodeLockedDescription: neutral[450],
      nodeAvailableBg: neutral[900],
      nodeAvailableBorder: green[400],
      nodeAvailableText: neutral[50],
      nodeAvailableDescription: neutral[450],
      nodeUnlockedBg: green[800],
      nodeUnlockedBorder: green[400],
      nodeUnlockedText: white,
      nodeUnlockedDescription: green[200],
      nodeDimmedBg: neutral[900],
      nodeDimmedBorder: neutral[500],
      nodeDimmedText: neutral[400],
      searchMatch: violet[400],

      edge: neutral[400],
      edgeUnlocked: green[400],
      edgeHighlight: violet[400],
      edgeDimmed: neutral[500],
      previewRelock: amber[400],
      previewRemove: red[400],
    },
  },
} satisfies Record<string, ThemeTokens>;

export type ThemeName = keyof typeof themes;

export const themeNames = Object.keys(themes) as ThemeName[];
