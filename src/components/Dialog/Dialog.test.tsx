import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../Button/Button';
import { ConfirmDialog } from './ConfirmDialog';
import { Dialog } from './Dialog';

/** A button that opens a dialog, to check what happens to focus around it. */
function DialogHarness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open</Button>
      {open && (
        <Dialog title="Settings" onClose={() => setOpen(false)}>
          <Button onClick={() => setOpen(false)}>Done</Button>
        </Dialog>
      )}
    </>
  );
}

describe('Dialog', () => {
  it('opens as a modal dialog named by its title', async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);
    await user.click(screen.getByRole('button', { name: 'Open' }));

    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(dialog).toHaveAttribute('open');
  });

  it('focuses its first control when it opens', async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);
    await user.click(screen.getByRole('button', { name: 'Open' }));

    expect(screen.getByRole('button', { name: 'Done' })).toHaveFocus();
  });

  it('asks the parent to close on Escape instead of closing itself', () => {
    const onClose = vi.fn();
    render(
      <Dialog title="Settings" onClose={onClose}>
        <p>Content</p>
      </Dialog>,
    );
    const dialog = screen.getByRole('dialog');

    const cancel = new Event('cancel', { cancelable: true });
    fireEvent(dialog, cancel);
    expect(onClose).toHaveBeenCalledOnce();
    expect(cancel.defaultPrevented).toBe(true);
  });

  describe('a click outside it', () => {
    /** The dialog's box on screen: 100 to 300 across, 100 to 200 down. */
    function renderPlaced() {
      const onClose = vi.fn();
      render(
        <Dialog title="Settings" onClose={onClose}>
          <input aria-label="Name" />
        </Dialog>,
      );
      const dialog = screen.getByRole('dialog');
      vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 100, 200, 100));
      return { dialog, onClose };
    }

    /** A press and release at the point, on the element. */
    function press(element: HTMLElement, clientX: number, clientY: number) {
      fireEvent.pointerDown(element, { clientX, clientY });
      fireEvent.click(element, { clientX, clientY });
    }

    it('asks the parent to close, the same as Escape', () => {
      const { dialog, onClose } = renderPlaced();
      press(dialog, 20, 20);
      expect(onClose).toHaveBeenCalledOnce();
    });

    it('doesn’t count a click on the dialog’s own padding', () => {
      const { dialog, onClose } = renderPlaced();
      press(dialog, 110, 110);
      expect(onClose).not.toHaveBeenCalled();
    });

    it('doesn’t count a click inside it', () => {
      const { onClose } = renderPlaced();
      press(screen.getByRole('textbox'), 20, 20);
      expect(onClose).not.toHaveBeenCalled();
    });

    it('doesn’t count a press that started inside, such as selecting text', () => {
      const { dialog, onClose } = renderPlaced();
      fireEvent.pointerDown(screen.getByRole('textbox'), { clientX: 150, clientY: 150 });
      fireEvent.click(dialog, { clientX: 20, clientY: 20 });
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  it('returns focus to the opener when it closes', async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);
    const opener = screen.getByRole('button', { name: 'Open' });

    await user.click(opener);
    await user.click(screen.getByRole('button', { name: 'Done' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });
});

describe('ConfirmDialog', () => {
  function renderConfirm(danger?: boolean) {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        title="Delete skill?"
        confirmLabel="Delete"
        danger={danger}
        onConfirm={onConfirm}
        onCancel={onCancel}
      >
        <p>This can’t be undone.</p>
      </ConfirmDialog>,
    );
    return { onConfirm, onCancel };
  }

  it('starts with Cancel focused, so Enter never confirms by accident', () => {
    renderConfirm();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('confirms or cancels', async () => {
    const user = userEvent.setup();
    const { onConfirm, onCancel } = renderConfirm();

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('styles the confirm button by how risky the action is', () => {
    renderConfirm(true);
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveAttribute(
      'data-variant',
      'danger',
    );
  });
});
