import { afterEach, describe, expect, it } from 'vitest';
import { SETTINGS_KEY } from '../settings/settingsStorage';
import {
  DEFAULT_FEEDBACK_SETTINGS,
  loadFeedbackSettings,
  saveFeedbackSettings,
} from './feedbackSettings';

afterEach(() => {
  localStorage.clear();
});

describe('feedback settings', () => {
  it('start with sound and haptics off', () => {
    expect(loadFeedbackSettings()).toEqual({ sound: false, volume: 0.5, haptics: false });
  });

  it('are saved, keeping the other settings', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme: 'dark' }));
    saveFeedbackSettings({ sound: true, volume: 0.8, haptics: true });

    expect(loadFeedbackSettings()).toEqual({ sound: true, volume: 0.8, haptics: true });
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toMatchObject({ theme: 'dark' });
  });

  it('fall back to the defaults for invalid values', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ sound: 'yes', volume: 3, haptics: 1 }));
    expect(loadFeedbackSettings()).toEqual(DEFAULT_FEEDBACK_SETTINGS);
  });
});
