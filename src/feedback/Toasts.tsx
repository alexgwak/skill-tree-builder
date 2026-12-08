import { useRef } from 'react';
import { Icon, type IconName } from '../components/Icon/Icon';
import type { Tone } from './notices';
import styles from './Toasts.module.css';
import { useToasts } from './useFeedback';

/** How long a toast stays, not counting time with the pointer over it or focus in it. */
export const TOAST_DURATION_MS = 6000;

export interface Toast {
  id: number;
  message: string;
  tone: Tone;
}

const TONE_ICONS: Record<Tone, IconName> = {
  info: 'info',
  success: 'check',
  warning: 'alert',
  error: 'alert',
};

interface ToastsProps {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}

/**
 * Short messages, stacked at the top of the nearest positioned container. Screen
 * readers already heard each one through the live region, so this list isn't live itself.
 *
 * Each toast has a close button, and goes away by itself after `TOAST_DURATION_MS`. The
 * time is kept by a CSS animation, which the stylesheet pauses while the pointer is over
 * the list or focus is in it, so there's always time to read a toast.
 */
export function Toasts({ toasts, onDismiss }: ToastsProps) {
  const listRef = useRef<HTMLOListElement>(null);

  if (toasts.length === 0) {
    return null;
  }

  // Closing a toast with the keyboard moves focus to the next one, so it isn't lost.
  const close = (id: number) => {
    const buttons = [...(listRef.current?.querySelectorAll('button') ?? [])];
    const index = toasts.findIndex((toast) => toast.id === id);
    if (buttons[index] === document.activeElement) {
      (buttons[index + 1] ?? buttons[index - 1])?.focus();
    }
    onDismiss(id);
  };

  return (
    <section className={styles.region} aria-label="Notifications">
      <ol ref={listRef} className={styles.list}>
        {toasts.map(({ id, message, tone }) => (
          <li key={id} className={styles.toast} data-tone={tone}>
            <Icon name={TONE_ICONS[tone]} className={styles.icon} />
            <p className={styles.message}>{message}</p>
            <button
              type="button"
              className={styles.close}
              aria-label="Dismiss notification"
              onClick={() => close(id)}
            >
              <Icon name="close" />
            </button>
            <span
              className={styles.timer}
              style={{ animationDuration: `${TOAST_DURATION_MS}ms` }}
              onAnimationEnd={() => onDismiss(id)}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * The `FeedbackProvider`'s toasts. The app places this where toasts cover the least: at
 * the top of the canvas, clear of the toolbar, the details panel and the zoom controls.
 * On larger screens they sit in its top right corner; on small ones, centered.
 */
export function ToastOutlet() {
  const { toasts, dismiss } = useToasts();
  return <Toasts toasts={toasts} onDismiss={dismiss} />;
}
