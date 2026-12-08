import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { loadThemePreference } from '../../theme/themePreference';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { SettingsMenu } from './SettingsMenu';

function renderMenu() {
  const user = userEvent.setup();
  render(
    <ThemeProvider>
      <SettingsMenu />
    </ThemeProvider>,
  );
  return { user };
}

afterEach(() => {
  localStorage.clear();
});

describe('SettingsMenu', () => {
  it('opens with focus on the chosen theme', async () => {
    const { user } = renderMenu();
    await user.click(screen.getByRole('button', { name: 'Settings' }));

    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Match the system' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Match the system' })).toHaveFocus();
  });

  it('applies and saves a theme as soon as it is chosen', async () => {
    const { user } = renderMenu();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await user.click(screen.getByRole('radio', { name: 'Dark' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(loadThemePreference()).toBe('dark');
  });

  it('closes with Done, returning focus to the Settings button', async () => {
    const { user } = renderMenu();
    const settings = screen.getByRole('button', { name: 'Settings' });
    await user.click(settings);
    await user.click(screen.getByRole('button', { name: 'Done' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(settings).toHaveFocus();
  });
});
