import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../../App';
import { saveTree } from '../../domain/persistence';
import { isCheatSheetPinned, setCheatSheetPinned } from '../../keyboard/cheatSheetSettings';
import { readSettings, writeSettings } from '../../settings/settingsStorage';
import { buildTree } from '../../test/treeBuilders';
import type { EditorMode } from './useEditorMode';

// Before as well as after: a test's last change is saved as the app unmounts, which
// happens after this file's own cleanup.
beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

/** The open dialog. Browsers make the rest of the page inert; the jsdom stand-in doesn't. */
const dialog = () => within(screen.getByRole('dialog'));

/**
 * The app. A saved tree opens in Play mode, so tests of building the tree (editing,
 * deleting) ask for Edit mode, as a user who had switched to it would find it.
 */
function renderApp({ mode }: { mode?: EditorMode } = {}) {
  const user = userEvent.setup();
  if (mode) {
    writeSettings({ mode });
  }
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

/** Selects a skill on the canvas the way the keyboard does: by focusing its node. */
async function selectNode(name: string) {
  const node = await screen.findByRole('group', { name });
  act(() => {
    node.focus();
  });
  return node;
}

describe('moving around with the keyboard', () => {
  it('starts with a link that skips past the toolbar to the skill tree', async () => {
    const { user } = renderApp();
    await user.tab();

    const link = screen.getByRole('link', { name: 'Skip to skill tree' });
    expect(link).toHaveFocus();
    const main = screen.getByRole('main');
    expect(link).toHaveAttribute('href', `#${main.id}`);
    // Focusable from the link, but not a Tab stop of its own.
    expect(main).toHaveAttribute('tabindex', '-1');
  });

  it('moves through the skills in the order they read, not the order they were added', async () => {
    const tree = buildTree({ skills: ['a', 'b', 'c'] });
    // c at the top, then b and a side by side below it.
    const at = (id: string, x: number, y: number) => ({ ...tree.skills[id]!, position: { x, y } });
    saveTree({ ...tree, skills: { a: at('a', 200, 150), b: at('b', 0, 150), c: at('c', 100, 0) } });
    const { user } = renderApp();
    await screen.findByRole('group', { name: 'a, Available' });
    act(() => {
      screen.getByRole('main').focus();
    });

    const order: (string | null | undefined)[] = [];
    for (let step = 0; step < 3; step += 1) {
      await user.tab();
      order.push(document.activeElement?.getAttribute('aria-label'));
    }
    expect(order).toEqual(['c, Available', 'b, Available', 'a, Available']);
  });
});

describe('a skill’s details', () => {
  /** a → b, where b has a description and a cost. */
  function saveDescribedTree() {
    const tree = buildTree({ skills: ['a', 'b'], edges: [['a', 'b']] });
    saveTree({
      ...tree,
      skills: { ...tree.skills, b: { ...tree.skills.b!, description: 'Second skill', cost: 3 } },
    });
  }

  it('in Play mode, show in a card beside the focused skill', async () => {
    saveDescribedTree();
    renderApp();
    await selectNode('b, Locked');

    const card = await screen.findByRole('tooltip');
    expect(card).toHaveTextContent('b');
    expect(card).toHaveTextContent('Locked');
    expect(card).toHaveTextContent('Second skill');
    expect(card).toHaveTextContent('Unlock a first.');
    expect(card).toHaveTextContent('Cost 3');
  });

  it('are read to screen readers as part of the skill, in either mode', async () => {
    saveDescribedTree();
    renderApp({ mode: 'edit' });
    expect(await screen.findByRole('group', { name: 'b, Locked' })).toHaveAccessibleDescription(
      /^Second skill\. Cost 3\. 0 of 1 prerequisite unlocked\. Unlock a first\./,
    );
  });

  it('in Edit mode, are a click away: the selected skill has Edit and Delete buttons', async () => {
    saveDescribedTree();
    const { user } = renderApp({ mode: 'edit' });
    await selectNode('b, Locked');
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(screen.getByRole('button', { name: 'Delete b' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit b' }));
    expect(dialog().getByLabelText('Description (optional)')).toHaveValue('Second skill');
    expect(dialog().getByLabelText('Cost (optional)')).toHaveValue('3');
  });

  it('in Play mode, the skill has no Edit or Delete buttons', async () => {
    saveDescribedTree();
    renderApp();
    await selectNode('b, Locked');
    expect(screen.queryByRole('button', { name: 'Edit b' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete b' })).toBeNull();
  });
});

describe('editing a skill', () => {
  it('saves changes, including prerequisites, and returns focus to Edit', async () => {
    // a → b, with a unlocked and b unlocked; c on its own.
    saveTree(buildTree({ skills: ['a', 'b', 'c'], edges: [['a', 'b']], unlocked: ['a', 'b'] }));
    const { user } = renderApp({ mode: 'edit' });
    await selectNode('b, Unlocked');
    await user.click(screen.getByRole('button', { name: 'Edit b' }));

    const name = dialog().getByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'Skill B');
    // Swap prerequisite a for c, which isn't unlocked: b is re-locked.
    await user.click(dialog().getByRole('checkbox', { name: 'a' }));
    await user.click(dialog().getByRole('checkbox', { name: 'c' }));
    await user.click(dialog().getByRole('button', { name: 'Save changes' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await screen.findByRole('group', { name: 'Skill B, Locked' })).toBeInTheDocument();
    // Its prerequisite is now c, not a.
    expect(screen.getByRole('group', { name: 'Skill B, Locked' })).toHaveAccessibleDescription(
      /Unlock c first\./,
    );
    expect(screen.getByRole('button', { name: 'Edit Skill B' })).toHaveFocus();
    // The re-lock is explained, under the skill's new name.
    expect(screen.getByRole('region', { name: 'Notifications' })).toHaveTextContent(
      'Skill B was re-locked: c is now required.',
    );
  });

  it('changes nothing when cancelled', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { user } = renderApp({ mode: 'edit' });
    await selectNode('a, Available');
    await user.click(screen.getByRole('button', { name: 'Edit a' }));
    await user.type(dialog().getByLabelText('Name'), ' renamed');
    await user.click(dialog().getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('group', { name: 'a, Available' })).toBeInTheDocument();
  });

  it('removes an optional field that is cleared', async () => {
    const tree = buildTree({ skills: ['a'] });
    saveTree({ ...tree, skills: { a: { ...tree.skills.a!, description: 'First skill' } } });
    const { user } = renderApp({ mode: 'edit' });
    const node = await selectNode('a, Available');
    expect(node).toHaveAccessibleDescription(/First skill/);

    await user.click(screen.getByRole('button', { name: 'Edit a' }));
    await user.clear(dialog().getByLabelText('Description (optional)'));
    await user.click(dialog().getByRole('button', { name: 'Save changes' }));

    expect(node).not.toHaveAccessibleDescription(/First skill/);
  });
});

describe('deleting a skill', () => {
  it('confirms with what will be removed, then moves to a neighboring skill', async () => {
    // a → b → c
    saveTree(
      buildTree({
        skills: ['a', 'b', 'c'],
        edges: [
          ['a', 'b'],
          ['b', 'c'],
        ],
      }),
    );
    const { user } = renderApp({ mode: 'edit' });
    await selectNode('b, Locked');
    await user.click(screen.getByRole('button', { name: 'Delete b' }));

    expect(screen.getByRole('dialog', { name: 'Delete skill?' })).toHaveTextContent(
      '“b” will be deleted, along with its 2 connections to other skills. This can’t be undone.',
    );
    await user.click(dialog().getByRole('button', { name: 'Delete' }));

    expect(screen.queryByRole('group', { name: /^b,/ })).toBeNull();
    // c lost its only prerequisite, so it is available now.
    expect(screen.getByRole('group', { name: 'c, Available' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('group', { name: 'a, Available' })).toHaveFocus());
    expect(screen.getByRole('group', { name: 'a, Available' })).toHaveClass('selected');
  });

  it('opens the confirmation from the Delete key, and cancelling keeps the skill', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { user } = renderApp({ mode: 'edit' });
    const node = await selectNode('a, Available');
    await user.keyboard('{Delete}');

    expect(dialog().getByText('“a” will be deleted. This can’t be undone.')).toBeInTheDocument();
    await user.click(dialog().getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(node).toBeInTheDocument();
    expect(node).toHaveFocus();
  });

  it('moves focus to Add skill after deleting the last skill', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { user } = renderApp({ mode: 'edit' });
    await selectNode('a, Available');
    await user.keyboard('{Backspace}');
    await user.click(dialog().getByRole('button', { name: 'Delete' }));

    expect(screen.queryAllByRole('group')).toEqual([]);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add skill' })).toHaveFocus());
  });
});

describe('unlocking and re-locking', () => {
  /** a → b → c, with the given skills unlocked. */
  const chain = (unlocked: string[]) =>
    buildTree({
      skills: ['a', 'b', 'c'],
      edges: [
        ['a', 'b'],
        ['b', 'c'],
      ],
      unlocked,
    });

  it('unlocks an available skill with Enter, making the next one available', async () => {
    saveTree(chain(['a']));
    const { user } = renderApp();
    await selectNode('b, Available');
    await user.keyboard('{Enter}');

    expect(screen.getByRole('group', { name: 'b, Unlocked' })).toHaveFocus();
    expect(screen.getByRole('group', { name: 'c, Available' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Unlocked b. c is now available.');
  });

  it('plays the unlock on the skill, and lights up what it made available', async () => {
    saveTree(chain(['a']));
    const { user } = renderApp();
    const node = await selectNode('b, Available');
    await user.keyboard('{Enter}');

    expect(node.querySelector('[data-status]')).toHaveAttribute('data-effect', 'unlocked');
    const c = screen.getByRole('group', { name: 'c, Available' });
    expect(c.querySelector('[data-status]')).toHaveAttribute('data-effect', 'available');
  });

  it('leaves a locked skill locked, and says what it needs', async () => {
    saveTree(chain(['a']));
    const { user } = renderApp();
    await selectNode('c, Locked');
    await user.keyboard('{Enter}');

    const node = screen.getByRole('group', { name: 'c, Locked' });
    expect(node).toHaveFocus();
    expect(node.querySelector('[data-status]')).toHaveAttribute('data-effect', 'rejected');
    expect(screen.getByRole('status')).toHaveTextContent('c is locked. Unlock b first.');
    const notifications = screen.getByRole('region', { name: 'Notifications' });
    expect(notifications).toHaveTextContent('c is locked. Unlock b first.');
  });

  it('re-locks a skill straight away when nothing depends on it', async () => {
    saveTree(buildTree({ skills: ['a'], unlocked: ['a'] }));
    const { user } = renderApp();
    await selectNode('a, Unlocked');
    await user.keyboard('{Enter}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('group', { name: 'a, Available' })).toBeInTheDocument();
  });

  it('confirms before re-locking the skills that depend on it', async () => {
    saveTree(chain(['a', 'b']));
    const { user } = renderApp();
    await selectNode('a, Unlocked');
    await user.keyboard('{Enter}');

    const confirm = screen.getByRole('dialog', { name: 'Re-lock skill?' });
    expect(confirm).toHaveTextContent(
      'Re-locking “a” will also re-lock 1 skill that depends on it:',
    );
    expect(within(confirm).getByRole('listitem')).toHaveTextContent('b');
    await user.click(dialog().getByRole('button', { name: 'Re-lock' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('group', { name: 'a, Available' })).toHaveFocus();
    expect(screen.getByRole('group', { name: 'b, Locked' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Re-locked a and 1 skill that depends on it.',
    );
  });

  it('changes nothing when the re-lock is cancelled', async () => {
    saveTree(chain(['a', 'b']));
    const { user } = renderApp();
    await selectNode('a, Unlocked');
    await user.keyboard('{Enter}');
    await user.click(dialog().getByRole('button', { name: 'Cancel' }));

    expect(screen.getByRole('group', { name: 'a, Unlocked' })).toHaveFocus();
    expect(screen.getByRole('group', { name: 'b, Unlocked' })).toBeInTheDocument();
  });
});

describe('previews', () => {
  /** The preview each skill shows, by name. */
  const previews = (): Record<string, string | undefined> =>
    Object.fromEntries(
      [...document.querySelectorAll<HTMLElement>('.react-flow__node')].map(
        (node): [string, string | undefined] => [
          node.getAttribute('aria-label')?.split(',')[0] ?? '',
          node.querySelector<HTMLElement>('[data-status]')?.dataset.preview,
        ],
      ),
    );

  it('shows what re-locking would do while the skill has focus, until it is acted on', async () => {
    // a → b, both unlocked.
    saveTree(buildTree({ skills: ['a', 'b'], edges: [['a', 'b']], unlocked: ['a', 'b'] }));
    const { user } = renderApp();
    await selectNode('b, Unlocked');
    await waitFor(() => expect(previews()).toEqual({ a: undefined, b: 'relock' }));

    await user.keyboard('{Enter}');
    expect(screen.getByRole('group', { name: 'b, Available' })).toHaveFocus();
    expect(previews()).toEqual({ a: undefined, b: undefined });
  });

  it('shows what will be removed while the delete confirmation is open', async () => {
    saveTree(buildTree({ skills: ['a', 'b'], edges: [['a', 'b']] }));
    const { user } = renderApp({ mode: 'edit' });
    await selectNode('a, Available');
    await user.keyboard('{Delete}');

    expect(previews()).toEqual({ a: 'remove', b: undefined });
    expect(document.querySelector('.react-flow__edge-path')).toHaveAttribute(
      'data-preview',
      'remove',
    );

    await user.click(dialog().getByRole('button', { name: 'Cancel' }));
    // Focus is back on the node. In Edit mode it has no preview of its own.
    await waitFor(() => expect(previews()).toEqual({ a: undefined, b: undefined }));
  });

  it('shows the whole re-lock chain while the re-lock confirmation is open', async () => {
    saveTree(buildTree({ skills: ['a', 'b'], edges: [['a', 'b']], unlocked: ['a', 'b'] }));
    const { user } = renderApp();
    await selectNode('a, Unlocked');
    await user.keyboard('{Enter}');

    expect(screen.getByRole('dialog', { name: 'Re-lock skill?' })).toBeInTheDocument();
    expect(previews()).toEqual({ a: 'relock', b: 'relock' });
  });
});

describe('searching', () => {
  // a → b → c, and d on its own.
  const searchTree = () =>
    buildTree({
      skills: ['a', 'b', 'c', 'd'],
      edges: [
        ['a', 'b'],
        ['b', 'c'],
      ],
    });
  const searchState = (name: string) =>
    screen
      .getByRole('group', { name: new RegExp(`^${name},`) })
      .querySelector('[data-search]')
      ?.getAttribute('data-search') ?? null;

  it('highlights matches and their paths, and fades the rest', async () => {
    saveTree(searchTree());
    const { user } = renderApp();
    await screen.findByRole('group', { name: 'a, Available' });
    await user.type(screen.getByRole('searchbox', { name: 'Search skills' }), 'b');

    await waitFor(() => expect(searchState('b')).toBe('match'));
    expect(searchState('a')).toBe('path');
    expect(searchState('c')).toBe('dimmed');
    expect(searchState('d')).toBe('dimmed');
    expect(screen.getByText('1 match')).toBeInTheDocument();
  });

  it('announces the match count once typing pauses', async () => {
    saveTree(searchTree());
    const { user } = renderApp();
    await screen.findByRole('group', { name: 'a, Available' });
    await user.type(screen.getByRole('searchbox'), 'zz');

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('No skills match.'));
  });

  it('goes to the first match with Enter, and clears with Escape', async () => {
    saveTree(searchTree());
    const { user } = renderApp();
    await screen.findByRole('group', { name: 'a, Available' });
    const field = screen.getByRole('searchbox');
    await user.type(field, 'c{Enter}');

    const c = screen.getByRole('group', { name: 'c, Locked' });
    await waitFor(() => expect(c).toHaveFocus());

    await user.click(field);
    await user.keyboard('{Escape}');
    expect(field).toHaveValue('');
    await waitFor(() => expect(searchState('d')).toBeNull());
  });

  it('shows only the matches and their paths when asked', async () => {
    saveTree(searchTree());
    const { user } = renderApp();
    await screen.findByRole('group', { name: 'a, Available' });
    await user.type(screen.getByRole('searchbox'), 'b');
    await user.click(await screen.findByRole('button', { name: 'Show matches only' }));

    await waitFor(() => expect(screen.queryByRole('group', { name: /^c,/ })).toBeNull());
    expect(screen.queryByRole('group', { name: /^d,/ })).toBeNull();
    expect(screen.getByRole('group', { name: 'a, Available' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'b, Locked' })).toBeInTheDocument();

    // Clearing the search shows every skill again.
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(await screen.findByRole('group', { name: /^d,/ })).toBeInTheDocument();
  });
});

describe('the keyboard cheat sheet', () => {
  const sheet = () => screen.queryByRole('region', { name: 'Keyboard shortcuts' });

  it('is pinned and unpinned with its shortcut, and remembered', async () => {
    const { user } = renderApp();
    expect(sheet()).toBeNull();

    await user.keyboard('?');
    expect(sheet()).toHaveTextContent('Add skillN');
    // An empty tree opens in Edit mode, so the keys on a skill are Edit mode's.
    expect(sheet()).toHaveTextContent('EditEnter or Space');
    expect(isCheatSheetPinned()).toBe(true);

    await user.keyboard('?');
    expect(sheet()).toBeNull();
    expect(isCheatSheetPinned()).toBe(false);
  });

  it('starts pinned when it was left pinned, and unpins with its own button', async () => {
    setCheatSheetPinned(true);
    const { user } = renderApp();
    expect(sheet()).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Unpin shortcuts' }));
    expect(sheet()).toBeNull();
    expect(isCheatSheetPinned()).toBe(false);
  });

  it('is pinned and unpinned from Settings', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const pin = dialog().getByRole('checkbox', { name: 'Pin shortcuts to the canvas' });
    expect(pin).not.toBeChecked();

    await user.click(pin);
    expect(sheet()).toBeInTheDocument();
    await user.click(pin);
    expect(sheet()).toBeNull();
  });
});

describe('Escape', () => {
  /** The selected skill, if any. Edit mode, so no details card is in the way. */
  const details = () => document.querySelector('.react-flow__node.selected');

  it('deselects the selected skill', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { user } = renderApp({ mode: 'edit' });
    await selectNode('a, Available');
    expect(details()).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(details()).toBeNull();
  });

  it('steps back through what was done, latest first, wherever focus is', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { user } = renderApp({ mode: 'edit' });
    await selectNode('a, Available');
    const search = screen.getByRole('searchbox');
    await user.click(search);
    await user.type(search, 'a');

    // The search, then focus in the field, then the details opened before both.
    await user.keyboard('{Escape}');
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    expect(details()).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(search).not.toHaveFocus();
    expect(details()).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(details()).toBeNull();
  });

  it('closes details opened after a search first, then clears the search', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { user } = renderApp({ mode: 'edit' });
    const search = screen.getByRole('searchbox');
    await user.type(search, 'a');
    await selectNode('a, Available');

    await user.keyboard('{Escape}');
    expect(details()).toBeNull();
    expect(search).toHaveValue('a');

    await user.keyboard('{Escape}');
    expect(search).toHaveValue('');
  });

  it('only closes a dialog while one is open', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { user } = renderApp({ mode: 'edit' });
    await selectNode('a, Available');
    await user.click(screen.getByRole('button', { name: 'Settings' }));

    await user.keyboard('{Escape}');
    expect(details()).toBeInTheDocument();
  });
});

describe('Edit and Play modes', () => {
  it('lets go of the selected skill on leaving Edit mode', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { user } = renderApp({ mode: 'edit' });
    const node = await selectNode('a, Available');
    expect(node).toHaveClass('selected');

    await user.keyboard('m');
    expect(node).not.toHaveClass('selected');
  });

  const modeOf = (name: string) => screen.getByRole('radio', { name });

  it('opens a tree with skills in Play mode, where a click unlocks', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    renderApp();
    expect(modeOf('Play')).toBeChecked();

    fireEvent.click(await screen.findByRole('group', { name: 'a, Available' }));
    expect(screen.getByRole('group', { name: 'a, Unlocked' })).toBeInTheDocument();
  });

  it('opens an empty tree in Edit mode', () => {
    renderApp();
    expect(modeOf('Edit')).toBeChecked();
  });

  it('in Edit mode, a click on a skill selects it and changes nothing', async () => {
    saveTree(buildTree({ skills: ['a', 'b'], edges: [['a', 'b']] }));
    renderApp({ mode: 'edit' });
    const locked = await selectNode('b, Locked');
    fireEvent.click(locked);

    expect(locked).toHaveClass('selected');
    expect(screen.getByRole('group', { name: 'b, Locked' })).toBeInTheDocument();
    // No warning that it is locked: nothing was asked of it.
    expect(screen.queryByRole('region', { name: 'Notifications' })).toBeNull();
  });

  it('switches with its shortcut, and remembers the mode', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { user } = renderApp();
    await user.keyboard('m');
    expect(modeOf('Edit')).toBeChecked();
    expect(readSettings().mode).toBe('edit');
  });

  it('switches to Edit mode when a skill is added', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Add skill' }));
    await user.keyboard('{Escape}');
    expect(modeOf('Edit')).toBeChecked();
  });
});
