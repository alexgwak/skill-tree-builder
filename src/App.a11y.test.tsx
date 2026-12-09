import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import App from './App';
import { saveTree } from './domain/persistence';
import { buildTree } from './test/treeBuilders';

/**
 * Checks the whole page with axe and lists any violations by rule and element, so a
 * failure says what is wrong. Color contrast is left out: jsdom doesn't lay pages out or
 * paint them, so axe can't measure it here. The theme tests check every color pair instead.
 */
async function violations() {
  const results = await axe.run(document.body, {
    rules: { 'color-contrast': { enabled: false } },
  });
  return results.violations.flatMap((violation) =>
    violation.nodes.map((node) => `${violation.id}: ${node.target.join(' ')}`),
  );
}

function renderApp() {
  const user = userEvent.setup();
  render(<App />);
  return { user };
}

// axe tries to draw text to find icon fonts; jsdom has no canvas, and says so on every try.
beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  localStorage.clear();
});

// a → b → c, with a unlocked; d on its own.
const tree = buildTree({
  skills: ['a', 'b', 'c', 'd'],
  edges: [
    ['a', 'b'],
    ['b', 'c'],
  ],
  unlocked: ['a'],
});

describe('accessibility checks (axe)', () => {
  it('passes with an empty tree', async () => {
    renderApp();
    expect(await violations()).toEqual([]);
  });

  it('passes with skills, one of them selected', async () => {
    saveTree(tree);
    renderApp();
    const node = await screen.findByRole('group', { name: 'b, Available' });
    act(() => {
      node.focus();
    });
    expect(await violations()).toEqual([]);
  });

  it('passes while searching, with a toast showing', async () => {
    saveTree(tree);
    const { user } = renderApp();
    await screen.findByRole('group', { name: 'a, Unlocked' });
    await user.type(screen.getByRole('searchbox', { name: 'Search skills' }), 'c');
    await user.click(screen.getByRole('button', { name: 'Show matches only' }));
    // Trying to unlock a locked skill explains why in a toast. The click is sent directly:
    // user-event's full pointer sequence also starts React Flow's drag handling, which
    // can't run in jsdom.
    fireEvent.click(screen.getByRole('group', { name: 'c, Locked' }));
    expect(screen.getByRole('region', { name: 'Notifications' })).toBeInTheDocument();
    expect(await violations()).toEqual([]);
  });

  it('passes with each dialog open', async () => {
    saveTree(tree);
    const { user } = renderApp();
    const node = await screen.findByRole('group', { name: 'a, Unlocked' });
    act(() => {
      node.focus();
    });

    await user.click(screen.getByRole('button', { name: 'Add skill' }));
    expect(await violations()).toEqual([]);
    await user.keyboard('{Escape}');

    // Add skill switched to Edit mode, where a selected skill has its buttons.
    act(() => {
      node.blur();
      node.focus();
    });
    await user.click(screen.getByRole('button', { name: 'Delete a' }));
    expect(await violations()).toEqual([]);
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(await violations()).toEqual([]);
  });
});
