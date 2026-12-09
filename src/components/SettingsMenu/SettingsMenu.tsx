import { useId, useRef, useState } from 'react';
import { useFeedbackSettings } from '../../feedback/useFeedback';
import { setCheatSheetPinned, useCheatSheetPinned } from '../../keyboard/cheatSheetSettings';
import { isShortcut, keyBindingsIn, type KeyScope } from '../../keyboard/keyBindings';
import { setShortcutsEnabled, useShortcutsEnabled } from '../../keyboard/shortcutSettings';
import { useShortcut } from '../../keyboard/useShortcut';
import type { ThemePreference } from '../../theme/themePreference';
import { useTheme } from '../../theme/useTheme';
import { Button } from '../Button/Button';
import { Dialog } from '../Dialog/Dialog';
import { Icon } from '../Icon/Icon';
import { Tooltip } from '../Tooltip/Tooltip';
import styles from './SettingsMenu.module.css';

/** The keyboard reference: every key, grouped by where it works. */
const KEY_GROUPS: { scope: KeyScope; title: string }[] = [
  { scope: 'anywhere', title: 'Shortcuts' },
  { scope: 'skill', title: 'On a skill' },
  { scope: 'search', title: 'In the search field' },
];

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/**
 * The Settings button, and the dialog it opens. Every choice applies and is saved at once,
 * so the dialog has no buttons of its own beyond the one that closes it.
 */
export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const settingsKey = useShortcut('settings', () => setOpen(true));
  return (
    <>
      <Tooltip label="Settings" shortcut={settingsKey}>
        <Button
          iconOnly
          aria-label="Settings"
          aria-keyshortcuts={settingsKey}
          onClick={() => setOpen(true)}
        >
          <Icon name="settings" size={18} />
        </Button>
      </Tooltip>
      {open && <SettingsDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { preference, setPreference } = useTheme();
  const { settings, setSettings, canVibrate } = useFeedbackSettings();
  const cheatSheetPinned = useCheatSheetPinned();
  const shortcutsEnabled = useShortcutsEnabled();
  const id = useId();
  const themeId = `${id}-theme`;
  const volumeId = `${id}-volume`;
  // Focus starts on the chosen theme, as it would when tabbing into the group.
  const chosenRef = useRef<HTMLInputElement>(null);

  return (
    <Dialog title="Settings" onClose={onClose} height="limited" initialFocusRef={chosenRef}>
      <div className={styles.sections}>
        <section className={styles.section}>
          <h3 className={styles.heading}>Appearance</h3>
          <div className={styles.rows}>
            <div className={styles.row}>
              <span id={themeId} className={styles.label}>
                Theme
              </span>
              {/* Radio buttons, drawn as one control with three segments. */}
              <div className={styles.segments} role="radiogroup" aria-labelledby={themeId}>
                {THEME_OPTIONS.map(({ value, label }) => (
                  <label key={value} className={styles.segment}>
                    <input
                      ref={value === preference ? chosenRef : undefined}
                      className="visually-hidden"
                      type="radio"
                      name={themeId}
                      value={value}
                      checked={value === preference}
                      onChange={() => setPreference(value)}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <h3 className={styles.heading}>Sound and vibration</h3>
          <div className={styles.rows}>
            <label className={styles.row}>
              <span className={styles.label}>Play sounds</span>
              <input
                className={styles.switch}
                type="checkbox"
                checked={settings.sound}
                onChange={(event) => setSettings({ ...settings, sound: event.target.checked })}
              />
            </label>
            <div className={styles.row} data-disabled={!settings.sound || undefined}>
              <label htmlFor={volumeId} className={styles.label}>
                Volume
              </label>
              <input
                id={volumeId}
                className={styles.range}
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
              <label className={styles.row}>
                <span className={styles.label}>Vibrate</span>
                <input
                  className={styles.switch}
                  type="checkbox"
                  checked={settings.haptics}
                  onChange={(event) => setSettings({ ...settings, haptics: event.target.checked })}
                />
              </label>
            )}
          </div>
          <p className={styles.hint}>Every sound and vibration comes with a change on screen.</p>
        </section>

        <section className={styles.section}>
          <h3 className={styles.heading}>Keyboard</h3>
          <div className={styles.rows}>
            <label className={styles.row}>
              <span className={styles.label}>Single-key shortcuts</span>
              <input
                className={styles.switch}
                type="checkbox"
                checked={shortcutsEnabled}
                onChange={(event) => setShortcutsEnabled(event.target.checked)}
              />
            </label>
            <label className={styles.row}>
              <span className={styles.label}>Pin shortcuts to the canvas</span>
              <input
                className={styles.switch}
                type="checkbox"
                checked={cheatSheetPinned}
                onChange={(event) => setCheatSheetPinned(event.target.checked)}
              />
            </label>
          </div>
          {KEY_GROUPS.map(({ scope, title }) => (
            <div key={scope} className={styles.keys}>
              <h4 className={styles.subheading}>{title}</h4>
              <dl className={styles.rows}>
                {keyBindingsIn(scope).map((binding) => (
                  // A shortcut that is turned off is dimmed: it does nothing for now.
                  <div
                    key={binding.display}
                    className={styles.row}
                    data-off={(!shortcutsEnabled && isShortcut(binding)) || undefined}
                  >
                    <dt className={styles.label}>{binding.label}</dt>
                    <dd className={styles.key}>
                      <kbd>{binding.display}</kbd>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </section>
      </div>
    </Dialog>
  );
}
