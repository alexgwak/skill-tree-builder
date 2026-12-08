import styles from './LiveRegion.module.css';

/** A message for screen readers. `id` changes with every message, even a repeated one. */
export interface Announcement {
  id: number;
  message: string;
  /** Interrupts whatever the screen reader is saying; for errors only. */
  urgent: boolean;
}

/**
 * Where screen readers hear what just happened. Both regions are always on the page,
 * because a live region added together with its message is often not read. Each message
 * is a new element, so the same message twice in a row is read twice.
 */
export function LiveRegion({ announcement }: { announcement: Announcement | null }) {
  const message = announcement && <p key={announcement.id}>{announcement.message}</p>;
  return (
    <div className={styles.hidden}>
      <div role="status">{announcement?.urgent === false && message}</div>
      <div role="alert">{announcement?.urgent && message}</div>
    </div>
  );
}
