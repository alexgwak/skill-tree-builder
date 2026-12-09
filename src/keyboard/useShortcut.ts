import { useEffect, useRef } from 'react';
import { isTyping } from './isTyping';
import { KEY_BINDINGS, matchesKey, type ShortcutName } from './keyBindings';
import { useShortcutsEnabled } from './shortcutSettings';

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
