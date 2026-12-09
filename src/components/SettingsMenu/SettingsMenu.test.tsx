import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FeedbackProvider } from '../../feedback/FeedbackProvider';
import type { FeedbackService } from '../../feedback/feedbackService';
import { loadFeedbackSettings } from '../../feedback/feedbackSettings';
import { loadThemePreference } from '../../theme/themePreference';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { SettingsMenu } from './SettingsMenu';

/** The settings menu, with a stand-in for the sound and haptics service. */
function renderMenu({ canVibrate = false } = {}) {
  const user = userEvent.setup();
  const service: FeedbackService = { canVibrate, configure: vi.fn(), play: vi.fn() };
  render(
    <ThemeProvider>
      <FeedbackProvider service={service}>
        <SettingsMenu />
      </FeedbackProvider>
    </ThemeProvider>,
  );
  return { user, service };
}

async function openSettings(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Settings' }));
}

afterEach(() => {
  localStorage.clear();
});

describe('SettingsMenu', () => {
  it('opens with focus on the chosen theme', async () => {
    const { user } = renderMenu();
    await user.click(screen.getByRole('button', { name: 'Settings' }));

    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'System' })).toHaveFocus();
  });

  it('applies and saves a theme as soon as it is chosen', async () => {
    const { user } = renderMenu();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await user.click(screen.getByRole('radio', { name: 'Dark' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(loadThemePreference()).toBe('dark');
  });

  it('closes with its close button, returning focus to the Settings button', async () => {
    const { user } = renderMenu();
    const settings = screen.getByRole('button', { name: 'Settings' });
    await user.click(settings);
    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(settings).toHaveFocus();
  });

  it('starts with sound off, and its volume unavailable', async () => {
    const { user } = renderMenu();
    await openSettings(user);

    expect(screen.getByRole('checkbox', { name: 'Play sounds' })).not.toBeChecked();
    expect(screen.getByRole('slider', { name: 'Volume' })).toBeDisabled();
  });

  it('turns sound on with a sample of it, and saves the volume', async () => {
    const { user, service } = renderMenu();
    await openSettings(user);
    await user.click(screen.getByRole('checkbox', { name: 'Play sounds' }));

    expect(service.play).toHaveBeenCalledWith('unlock');
    const volume = screen.getByRole('slider', { name: 'Volume' });
    fireEvent.change(volume, { target: { value: '80' } });

    expect(volume).toHaveAttribute('aria-valuetext', '80%');
    expect(loadFeedbackSettings()).toEqual({ sound: true, volume: 0.8, haptics: false });
    expect(service.configure).toHaveBeenLastCalledWith({
      sound: true,
      volume: 0.8,
      haptics: false,
    });
  });

  it('offers vibration only where the device can vibrate', async () => {
    const { user } = renderMenu({ canVibrate: true });
    await openSettings(user);
    await user.click(screen.getByRole('checkbox', { name: 'Vibrate' }));
    expect(loadFeedbackSettings().haptics).toBe(true);
  });

  it('hides vibration where the device can’t vibrate', async () => {
    const { user } = renderMenu();
    await openSettings(user);
    expect(screen.queryByRole('checkbox', { name: 'Vibrate' })).toBeNull();
  });

  it('opens with its shortcut, and lists every key', async () => {
    const { user } = renderMenu();
    await user.keyboard('s');
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    // The reference lists every key: shortcuts, and the keys on a skill and in search.
    expect(dialog).toHaveTextContent('Add skillN');
    expect(dialog).toHaveTextContent('Unlock or re-lockEnter or Space');
    expect(dialog).toHaveTextContent('Close or clear the latestEsc');
  });

  it('turns the single-key shortcuts off and on', async () => {
    const { user } = renderMenu();
    await openSettings(user);
    const toggle = screen.getByRole('checkbox', { name: 'Single-key shortcuts' });
    expect(toggle).toBeChecked();

    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.keyboard('s');
    expect(screen.queryByRole('dialog')).toBeNull();

    await openSettings(user);
    await user.click(screen.getByRole('checkbox', { name: 'Single-key shortcuts' }));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.keyboard('s');
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
  });
});
