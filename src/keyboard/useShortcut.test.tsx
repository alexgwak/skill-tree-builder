import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { areShortcutsEnabled, setShortcutsEnabled } from './shortcutSettings';
import { useShortcut } from './useShortcut';

function AddSkill({ onAdd, dialog = false }: { onAdd: () => void; dialog?: boolean }) {
  const key = useShortcut('addSkill', onAdd);
  return (
    <>
      <output>{key ?? 'off'}</output>
      <input aria-label="Name" />
      <input type="radio" aria-label="Edit" />
      {dialog && <dialog open />}
    </>
  );
}

afterEach(() => {
  localStorage.clear();
});

describe('useShortcut', () => {
  it('does nothing once shortcuts are turned off, and saves the choice', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<AddSkill onAdd={onAdd} />);

    act(() => setShortcutsEnabled(false));
    expect(screen.getByRole('status')).toHaveTextContent('off');
    await user.keyboard('n');
    expect(onAdd).not.toHaveBeenCalled();
    expect(areShortcutsEnabled()).toBe(false);

    act(() => setShortcutsEnabled(true));
    await user.keyboard('n');
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it('runs the action on its key, and gives the key to show', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<AddSkill onAdd={onAdd} />);

    expect(screen.getByRole('status')).toHaveTextContent('N');
    await user.keyboard('n');
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it('leaves the key alone while typing in a field', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<AddSkill onAdd={onAdd} />);

    await user.type(screen.getByRole('textbox'), 'n');
    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox')).toHaveValue('n');
  });

  it('still works with focus on a control that takes no text, such as a radio button', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<AddSkill onAdd={onAdd} />);

    await user.click(screen.getByRole('radio'));
    await user.keyboard('n');
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it('does nothing while a dialog is open', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<AddSkill onAdd={onAdd} dialog />);

    await user.keyboard('n');
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('leaves presses with Ctrl, Alt or Command to the browser', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<AddSkill onAdd={onAdd} />);

    await user.keyboard('{Control>}n{/Control}{Alt>}n{/Alt}{Meta>}n{/Meta}');
    expect(onAdd).not.toHaveBeenCalled();
  });
});
