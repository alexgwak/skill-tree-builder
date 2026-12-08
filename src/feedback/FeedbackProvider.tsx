import { useCallback, useRef, useState, type ReactNode } from 'react';
import { FeedbackContext, type ReportFeedback } from './FeedbackContext';
import { LiveRegion, type Announcement } from './LiveRegion';
import { describeEvent } from './notices';
import { Toasts, type Toast } from './Toasts';

/** Older toasts make way once there are more than this. */
const MAX_TOASTS = 3;

/**
 * Turns reported events into feedback: every event is announced to screen readers, and
 * the ones that need explaining are shown as toasts too.
 */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const report = useCallback<ReportFeedback>((event, tree) => {
    const { message, tone, toast } = describeEvent(tree, event);
    nextId.current += 1;
    const id = nextId.current;
    setAnnouncement({ id, message, urgent: tone === 'error' });
    if (toast) {
      // The same message again replaces the old toast, so repeating an action doesn't
      // stack copies, and its time starts over.
      setToasts((previous) =>
        [...previous.filter((item) => item.message !== message), { id, message, tone }].slice(
          -MAX_TOASTS,
        ),
      );
    }
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  return (
    <FeedbackContext value={report}>
      {children}
      <LiveRegion announcement={announcement} />
      <Toasts toasts={toasts} onDismiss={dismiss} />
    </FeedbackContext>
  );
}
