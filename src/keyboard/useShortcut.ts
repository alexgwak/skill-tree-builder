import { useEffect, useRef } from 'react';
import { KEY_BINDINGS, matchesKey, type ShortcutName } from './keyBindings';
import { useShortcutsEnabled } from './shortcutSettings';

/** Inputs that take no text, so a key pressed on one is still free to be a shortcut. */
const NOT_TEXT_INPUTS = new Set(['checkbox', 'radio', 'range', 'button', 'submit', 'reset']);

/**
 * Whether a key press is text and not a shortcut: typed in a field, or anywhere while a
 * dialog is open.
 */
function isTyping(target: EventTarget | null): boolean {
  if (document.querySelector('dialog[open]')) {
    return true;
  }
  if (target instanceof HTMLInputElement) {
    return !NOT_TEXT_INPUTS.has(target.type);
  }
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches('textarea, select'))
  );
}

/**
 * Runs `action` when the shortcut's key is pressed, wherever focus is, unless shortcuts
 * are turned off, the user is typing, or a dialog is open. A press with Ctrl, Alt or the
 * Command key is left to the browser.
 *
 * Returns the key to show for it, such as in a tooltip and `aria-keyshortcuts`, or
 * `undefined` while shortcuts are off.
 */
export function useShortcut(name: ShortcutName, action: () => void): string | undefined {
  const enabled = useShortcutsEnabled();
  // The latest action, without listening again each time it changes.
  const actionRef = useRef(action);
  useEffect(() => {
    actionRef.current = action;
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        isTyping(event.target) ||
        !matchesKey(name, event)
      ) {
        return;
      }
      // Such as "/" starting the browser's own quick find.
      event.preventDefault();
      actionRef.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [enabled, name]);

  return enabled ? KEY_BINDINGS[name].display : undefined;
}
