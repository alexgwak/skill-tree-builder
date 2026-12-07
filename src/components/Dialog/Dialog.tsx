import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import styles from './Dialog.module.css';

interface DialogProps {
  title: string;
  /** Called when the user dismisses the dialog with Escape. The parent then unmounts it. */
  onClose: () => void;
  children: ReactNode;
  /** What to focus when the dialog opens. Defaults to its first focusable control. */
  initialFocusRef?: RefObject<HTMLElement | null>;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * A modal dialog built on the native `<dialog>` element, which already keeps focus inside,
 * makes the rest of the page inert and closes on Escape.
 *
 * Render it only while it should be open. It opens when it mounts, and when it unmounts it
 * returns focus to whatever was focused before it opened, such as the button that opened it.
 */
export function Dialog({ title, onClose, children, initialFocusRef }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    // Browsers focus the first focusable control on their own; doing it here as well lets
    // a caller choose another one, and behaves the same everywhere.
    const target = initialFocusRef?.current ?? dialog?.querySelector<HTMLElement>(FOCUSABLE);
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

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby={titleId} onCancel={onCancel}>
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      {children}
    </dialog>
  );
}
