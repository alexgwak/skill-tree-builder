import { useId, useRef, useState } from 'react';
import { useFeedbackSettings } from '../../feedback/useFeedback';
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
        {/* Only the icon shows on small screens; the name is still read out. */}
        <span className="visually-hidden-small">Settings</span>
      </Button>
      {open && <SettingsDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { preference, setPreference } = useTheme();
  const { settings, setSettings, canVibrate } = useFeedbackSettings();
  const name = useId();
  const volumeId = useId();
  const hintId = useId();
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
        <fieldset className={styles.group} aria-describedby={hintId}>
          <legend className={styles.legend}>Sound and vibration</legend>
          <label className={styles.option}>
            <input
              type="checkbox"
              checked={settings.sound}
              onChange={(event) => setSettings({ ...settings, sound: event.target.checked })}
            />
            Play sounds
          </label>
          <div className={styles.volume}>
            <label htmlFor={volumeId}>Volume</label>
            <input
              id={volumeId}
              type="range"
              min={0}
              max={100}
              step={10}
              value={Math.round(settings.volume * 100)}
              aria-valuetext={`${Math.round(settings.volume * 100)}%`}
              disabled={!settings.sound}
              onChange={(event) =>
                setSettings({ ...settings, volume: Number(event.target.value) / 100 })
              }
            />
          </div>
          {/* Hidden where the device can't vibrate, such as most desktops. */}
          {canVibrate && (
            <label className={styles.option}>
              <input
                type="checkbox"
                checked={settings.haptics}
                onChange={(event) => setSettings({ ...settings, haptics: event.target.checked })}
              />
              Vibrate
            </label>
          )}
          <p id={hintId} className={styles.hint}>
            Every sound and vibration comes with a change on screen.
          </p>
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
