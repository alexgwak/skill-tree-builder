import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Tooltip, TooltipProvider } from './Tooltip';

describe('Tooltip', () => {
  it('shows nothing until the control is hovered or focused', () => {
    render(
      <Tooltip label="Add skill">
        <button aria-label="Add skill">+</button>
      </Tooltip>,
    );
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('shows on keyboard focus, and describes the control', async () => {
    const user = userEvent.setup();
    render(
      <Tooltip label="Add skill">
        <button aria-label="Add skill">+</button>
      </Tooltip>,
    );
    await user.tab();

    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Add skill');
    expect(screen.getByRole('button', { name: 'Add skill' })).toHaveAccessibleDescription(
      'Add skill',
    );
  });

  it('hides when focus leaves, and on Escape', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <Tooltip label="Zoom in">
          <button aria-label="Zoom in">+</button>
        </Tooltip>
        <Tooltip label="Zoom out">
          <button aria-label="Zoom out">−</button>
        </Tooltip>
      </TooltipProvider>,
    );
    await user.tab();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Zoom in');

    await user.tab();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Zoom out');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('stays closed when focus arrives without Tab, such as when a dialog hands it back', async () => {
    const user = userEvent.setup();
    render(
      <Tooltip label="Settings">
        <button aria-label="Settings">S</button>
      </Tooltip>,
    );
    const button = screen.getByRole('button', { name: 'Settings' });

    act(() => button.focus());
    expect(button).toHaveFocus();
    expect(screen.queryByRole('tooltip')).toBeNull();

    // Tabbing away and back still shows it.
    await user.tab();
    await user.tab({ shift: true });
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Settings');
  });

  it('is placed inside a dialog when its control is in one, so it shows above it', async () => {
    const user = userEvent.setup();
    render(
      <dialog open>
        <Tooltip label="Clear">
          <button aria-label="Clear">×</button>
        </Tooltip>
      </dialog>,
    );
    await user.tab();
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip.closest('dialog')).not.toBeNull();
  });
});
