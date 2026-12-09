/** Inputs that take no text, so a key pressed on one is still free to be a shortcut. */
const NOT_TEXT_INPUTS = new Set(['checkbox', 'radio', 'range', 'button', 'submit', 'reset']);

/**
 * Whether a key press is text and not a command: typed in a field, or anywhere while a
 * dialog is open.
 */
export function isTyping(target: EventTarget | null): boolean {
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
