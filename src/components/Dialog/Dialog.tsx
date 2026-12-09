import {
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import { Icon } from '../Icon/Icon';
import { Tooltip } from '../Tooltip/Tooltip';
import styles from './Dialog.module.css';

interface DialogProps {
  title: string;
  /**
   * Called when the user dismisses the dialog: with its close button, Escape, or a click
   * outside it. The parent then unmounts it.
   */
  onClose: () => void;
  children: ReactNode;
  /**
   * `limited` keeps the dialog to a moderate height however much it holds, and its content
   * scrolls. By default it grows with its content, up to the height of the screen.
   */
  height?: 'content' | 'limited';
  /** The dialog's actions, shown in a bar along its bottom edge. */
  footer?: ReactNode;
  /** What to focus when the dialog opens. Defaults to the first control in its content. */
  initialFocusRef?: RefObject<HTMLElement | null>;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Whether a pointer event happened on the backdrop. A modal dialog's backdrop sends its
 * events to the dialog itself, so it is told apart from the dialog by where the pointer is.
 */
function isOnBackdrop(event: MouseEvent<HTMLDialogElement>): boolean {
  if (event.target !== event.currentTarget) {
    return false;
  }
  const box = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  );
}

/**
 * A modal dialog built on the native `<dialog>` element, which already keeps focus inside,
 * makes the rest of the page inert and closes on Escape. A click outside it closes it too.
 *
 * Every dialog has the same three parts: a header with its title and a close button, its
 * content, which scrolls when it is too tall for the screen, and optionally a footer for
 * its actions, which stays in view.
 *
 * Render it only while it should be open. It opens when it mounts, and when it unmounts it
 * returns focus to whatever was focused before it opened, such as the button that opened it.
 */
export function Dialog({
  title,
  onClose,
  children,
  height = 'content',
  footer,
  initialFocusRef,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const pressedOnBackdrop = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    // Browsers focus the first focusable control on their own, which would be the close
    // button. Focus starts in the content instead, or where the caller says.
    const target =
      initialFocusRef?.current ??
      bodyRef.current?.querySelector<HTMLElement>(FOCUSABLE) ??
      dialog?.querySelector<HTMLElement>(FOCUSABLE);
    target?.focus();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus();
      }
    };
  }, [initialFocusRef]);

  // Escape fires `cancel`. Closing is left to the parent, so its state stays the only
  // record of whether the dialog is open.
  const onCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onClose();
  };

  // Only a press that starts on the backdrop counts. Otherwise selecting text in a field
  // and letting go outside the dialog would close it.
  const onPointerDown = (event: MouseEvent<HTMLDialogElement>) => {
    pressedOnBackdrop.current = isOnBackdrop(event);
  };
  const onClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (pressedOnBackdrop.current && isOnBackdrop(event)) {
      onClose();
    }
    pressedOnBackdrop.current = false;
  };

  return (
    // Escape is the keyboard's way to do the same, so the click needs no key handler.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      className={styles.dialog}
      data-height={height}
      aria-labelledby={titleId}
      onCancel={onCancel}
      onPointerDown={onPointerDown}
      onClick={onClick}
    >
      {/* Plain elements: a <header> or <footer> here would count as the page's own. */}
      <div className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <Tooltip label="Close" shortcut="Esc">
          <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </Tooltip>
      </div>
      <div ref={bodyRef} className={styles.body}>
        {children}
      </div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </dialog>
  );
}
