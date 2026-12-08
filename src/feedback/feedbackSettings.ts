import { readSettings, writeSettings } from '../settings/settingsStorage';

export interface FeedbackSettings {
  sound: boolean;
  /** From 0 (silent) to 1. */
  volume: number;
  haptics: boolean;
}

/** Sound and vibration are off until the user turns them on. */
export const DEFAULT_FEEDBACK_SETTINGS: FeedbackSettings = {
  sound: false,
  volume: 0.5,
  haptics: false,
};

/** The saved settings, with the default for any that are missing or invalid. */
export function loadFeedbackSettings(): FeedbackSettings {
  const { sound, volume, haptics } = readSettings();
  const defaults = DEFAULT_FEEDBACK_SETTINGS;
  return {
    sound: typeof sound === 'boolean' ? sound : defaults.sound,
    volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : defaults.volume,
    haptics: typeof haptics === 'boolean' ? haptics : defaults.haptics,
  };
}

export function saveFeedbackSettings(settings: FeedbackSettings): void {
  writeSettings({ ...settings });
}
