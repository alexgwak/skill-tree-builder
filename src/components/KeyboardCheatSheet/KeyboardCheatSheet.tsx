import { isShortcut, keyBindingsIn } from '../../keyboard/keyBindings';
import { useShortcutsEnabled } from '../../keyboard/shortcutSettings';
import { Icon } from '../Icon/Icon';
import type { EditorMode } from '../SkillEditor/useEditorMode';
import { Tooltip } from '../Tooltip/Tooltip';
import styles from './KeyboardCheatSheet.module.css';

interface KeyboardCheatSheetProps {
  /** Its own button asks to unpin it. */
  onUnpin: () => void;
  /** The keys on a skill depend on the mode. */
  mode: EditorMode;
}

/**
 * The keys worth having in view while working on a tree, pinned to a corner of the canvas:
 * the shortcuts, and what the keys do on a skill in the current mode. The full reference
 * is in Settings.
 */
export function KeyboardCheatSheet({ onUnpin, mode }: KeyboardCheatSheetProps) {
  // With the shortcuts turned off, only the keys that still work are listed.
  const shortcutsEnabled = useShortcutsEnabled();
  const anywhere = keyBindingsIn('anywhere').filter(
    (binding) => shortcutsEnabled || !isShortcut(binding),
  );
  return (
    <section className={styles.sheet} aria-label="Keyboard shortcuts">
      <div className={styles.header}>
        <h2 className={styles.title}>Shortcuts</h2>
        <Tooltip label="Unpin" side="left">
          <button
            type="button"
            className={styles.unpin}
            aria-label="Unpin shortcuts"
            onClick={onUnpin}
          >
            <Icon name="close" size={14} />
          </button>
        </Tooltip>
      </div>
      <dl className={styles.keys}>
        {anywhere.map(({ display, label }) => (
          <div key={display} className={styles.row}>
            <dt>{label}</dt>
            <dd>
              <kbd>{display}</kbd>
            </dd>
          </div>
        ))}
      </dl>
      <h3 className={styles.subtitle}>On a skill</h3>
      <dl className={styles.keys}>
        {keyBindingsIn(mode).map(({ display, label }) => (
          <div key={display} className={styles.row}>
            <dt>{label}</dt>
            <dd>
              <kbd>{display}</kbd>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
