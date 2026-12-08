import { useId, useRef, useState } from 'react';
import type { ThemePreference } from '../../theme/themePreference';
import { useTheme } from '../../theme/useTheme';
import { Button } from '../Button/Button';
import { Dialog } from '../Dialog/Dialog';
import dialogStyles from '../Dialog/Dialog.module.css';
import { Icon } from '../Icon/Icon';
import styles from './SettingsMenu.module.css';

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Match the system' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** The Settings button, and the dialog it opens. Every choice applies and is saved at once. */
export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Icon name="settings" />
        Settings
      </Button>
      {open && <SettingsDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { preference, setPreference } = useTheme();
  const name = useId();
  // Focus starts on the chosen theme, as it would when tabbing into the group.
  const chosenRef = useRef<HTMLInputElement>(null);

  return (
    <Dialog title="Settings" onClose={onClose} initialFocusRef={chosenRef}>
      <div className={styles.sections}>
        <fieldset className={styles.group}>
          <legend className={styles.legend}>Theme</legend>
          {THEME_OPTIONS.map(({ value, label }) => (
            <label key={value} className={styles.option}>
              <input
                ref={value === preference ? chosenRef : undefined}
                type="radio"
                name={name}
                value={value}
                checked={value === preference}
                onChange={() => setPreference(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      </div>
      <div className={dialogStyles.actions}>
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Dialog>
  );
}
