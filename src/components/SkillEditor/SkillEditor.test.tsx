import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../../App';
import { saveTree } from '../../domain/persistence';
import { buildTree } from '../../test/treeBuilders';

afterEach(() => {
  localStorage.clear();
});

/** The open dialog. Browsers make the rest of the page inert; the jsdom stand-in doesn't. */
const dialog = () => within(screen.getByRole('dialog'));

function renderApp() {
  const user = userEvent.setup();
  render(<App />);
  return { user };
}

describe('adding a skill', () => {
  it('adds the skill, then selects it and moves focus to it', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Add skill' }));
    await user.type(screen.getByLabelText('Name'), 'Skill A');
    await user.click(dialog().getByRole('button', { name: 'Add skill' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    const node = await screen.findByRole('group', { name: 'Skill A, Available' });
    expect(node).toHaveClass('selected');
    await waitFor(() => expect(node).toHaveFocus());
  });

  it('adds the skill with its chosen prerequisites', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { user } = renderApp();
    await screen.findByRole('group', { name: 'a, Available' });

    await user.click(screen.getByRole('button', { name: 'Add skill' }));
    await user.type(screen.getByLabelText('Name'), 'Skill B');
    await user.click(screen.getByRole('checkbox', { name: 'a' }));
    await user.click(dialog().getByRole('button', { name: 'Add skill' }));

    // b needs a, which isn't unlocked, so b starts locked.
    expect(await screen.findByRole('group', { name: 'Skill B, Locked' })).toBeInTheDocument();
  });

  it('returns focus to the Add skill button when cancelled', async () => {
    const { user } = renderApp();
    const addButton = screen.getByRole('button', { name: 'Add skill' });
    await user.click(addButton);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(addButton).toHaveFocus();
  });
});
