/**
 * Every key the app responds to, in one place. Handlers match key presses against this
 * list, and everything that tells the user about a key reads it from here: tooltips, the
 * reference in Settings, and the instructions screen readers hear on a skill. So what a
 * key is said to do and what it does can't drift apart.
 *
 * A binding's scope says where it works:
 *
 * - `anywhere`: keys that work wherever focus is. Most are shortcuts, single character
 *   keys that are ignored while typing (see `useShortcut`). A single character is easy to
 *   press by accident, or to trigger with speech input, so the shortcuts can be turned
 *   off in Settings, as WCAG 2.1.4 asks. Escape is handled by `escapeStack`, and always
 *   works.
 * - `edit`, `play`: keys on a skill that has focus, in each of the editor's modes. The
 *   canvas handles them.
 * - `search`: keys in the search field, which handles them.
 */
export type KeyScope = 'anywhere' | 'edit' | 'play' | 'search';

export interface KeyBinding {
  /** The `KeyboardEvent.key` values that count. Letters are in upper case. */
  keys: readonly string[];
  /** The keys as shown to the user, such as "N" or "Enter or Space". */
  display: string;
  /** What the keys do. */
  label: string;
  scope: KeyScope;
}

export const KEY_BINDINGS = {
  search: { keys: ['/'], display: '/', label: 'Search skills', scope: 'anywhere' },
  addSkill: { keys: ['N'], display: 'N', label: 'Add skill', scope: 'anywhere' },
  settings: { keys: ['S'], display: 'S', label: 'Settings', scope: 'anywhere' },
  // "+" is Shift and "=" on most keyboards, so both count.
  zoomIn: { keys: ['+', '='], display: '+', label: 'Zoom in', scope: 'anywhere' },
  zoomOut: { keys: ['-'], display: '-', label: 'Zoom out', scope: 'anywhere' },
  fitView: { keys: ['F'], display: 'F', label: 'Fit view', scope: 'anywhere' },
  mode: { keys: ['M'], display: 'M', label: 'Switch between Edit and Play', scope: 'anywhere' },
  cheatSheet: { keys: ['?'], display: '?', label: 'Pin or unpin shortcuts', scope: 'anywhere' },
  // Steps back through what was opened or typed, latest first (see `escapeStack`).
  dismiss: {
    keys: ['Escape'],
    display: 'Esc',
    label: 'Close or clear the latest',
    scope: 'anywhere',
  },

  editSkill: { keys: ['Enter', ' '], display: 'Enter or Space', label: 'Edit', scope: 'edit' },
  // Handled by React Flow, which moves the focused node; listed here to be shown.
  moveSkill: {
    keys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
    display: 'Arrow keys',
    label: 'Move',
    scope: 'edit',
  },
  // Also deletes the selected connection, which the canvas listens for itself.
  deleteSkill: {
    keys: ['Delete', 'Backspace'],
    display: 'Delete',
    label: 'Delete',
    scope: 'edit',
  },

  activateSkill: {
    keys: ['Enter', ' '],
    display: 'Enter or Space',
    label: 'Unlock or re-lock',
    scope: 'play',
  },

  goToMatch: { keys: ['Enter'], display: 'Enter', label: 'Go to the first match', scope: 'search' },
} as const satisfies Record<string, KeyBinding>;

export type KeyName = keyof typeof KEY_BINDINGS;

/** The shortcuts: the keys that work anywhere, apart from Escape (see `escapeStack`). */
export type ShortcutName = Exclude<
  {
    [Name in KeyName]: (typeof KEY_BINDINGS)[Name]['scope'] extends 'anywhere' ? Name : never;
  }[KeyName],
  'dismiss'
>;

/** Whether the key press is one of the binding's keys. Letters match in either case. */
export function matchesKey(name: KeyName, event: { key: string }): boolean {
  const pressed = event.key.length === 1 ? event.key.toUpperCase() : event.key;
  return (KEY_BINDINGS[name].keys as readonly string[]).includes(pressed);
}

/**
 * Whether the binding is a shortcut: a single character that works anywhere, which the
 * user can turn off.
 */
export function isShortcut({ keys, scope }: KeyBinding): boolean {
  return scope === 'anywhere' && keys.every((key) => key.length === 1);
}

/** The bindings of one scope, in the order they are listed above. */
export function keyBindingsIn(scope: KeyScope): KeyBinding[] {
  return Object.values<KeyBinding>(KEY_BINDINGS).filter((binding) => binding.scope === scope);
}

/** One scope's keys in a sentence each, such as "Arrow keys: Move." */
export function describeKeys(scope: KeyScope): string {
  return keyBindingsIn(scope)
    .map(({ display, label }) => `${display}: ${label}.`)
    .join(' ');
}
