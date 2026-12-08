import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Toasts, type Toast } from './Toasts';

const toasts: Toast[] = [
  { id: 1, message: 'First', tone: 'info' },
  { id: 2, message: 'Second', tone: 'error' },
];

describe('Toasts', () => {
  it('shows each message in a list of notifications', () => {
    render(<Toasts toasts={toasts} onDismiss={() => {}} />);
    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(
      within(region)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['First', 'Second']);
  });

  it('shows nothing when there are no toasts', () => {
    render(<Toasts toasts={[]} onDismiss={() => {}} />);
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('closes a toast with its button, moving focus to the next one', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(<Toasts toasts={toasts} onDismiss={onDismiss} />);
    const [first, second] = screen.getAllByRole('button', { name: 'Dismiss notification' });

    await user.click(first!);
    expect(onDismiss).toHaveBeenCalledWith(1);
    expect(second).toHaveFocus();
  });

  it('dismisses a toast when its time runs out', () => {
    const onDismiss = vi.fn();
    render(<Toasts toasts={toasts} onDismiss={onDismiss} />);
    // The time is kept by a CSS animation, which jsdom doesn't run. jsdom has no
    // AnimationEvent, so React listens for the prefixed event name instead.
    const timer = screen.getAllByRole('listitem')[0]!.lastElementChild!;
    act(() => {
      timer.dispatchEvent(new Event('webkitAnimationEnd', { bubbles: true }));
    });
    expect(onDismiss).toHaveBeenCalledWith(1);
  });
});
