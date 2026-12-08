import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { SkillId, TreeState } from '../../domain/types';
import { buildTree } from '../../test/treeBuilders';
import { SkillDetailsPanel } from './SkillDetailsPanel';

// a → b → c, with a unlocked.
const base = buildTree({
  skills: ['a', 'b', 'c'],
  edges: [
    ['a', 'b'],
    ['b', 'c'],
  ],
  unlocked: ['a'],
});
const tree: TreeState = {
  ...base,
  skills: { ...base.skills, b: { ...base.skills.b!, description: 'Second skill', cost: 3 } },
};

function renderPanel(selectedId: SkillId | null) {
  const onSelectSkill = vi.fn();
  const onActivate = vi.fn();
  const onPreview = vi.fn();
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  render(
    <SkillDetailsPanel
      tree={tree}
      selectedId={selectedId}
      onSelectSkill={onSelectSkill}
      onActivate={onActivate}
      onPreview={onPreview}
      onEdit={onEdit}
      onDelete={onDelete}
    />,
  );
  return { onSelectSkill, onActivate, onPreview, onEdit, onDelete, user: userEvent.setup() };
}

const toggleButton = () => screen.getByText('Details').closest('button')!;

describe('SkillDetailsPanel', () => {
  it('asks for a selection when nothing is selected', () => {
    renderPanel(null);
    expect(screen.getByRole('complementary', { name: 'Skill details' })).toBeInTheDocument();
    expect(screen.getByText('Select a skill to see its details here.')).toBeInTheDocument();
  });

  it('treats a selected skill that no longer exists as no selection', () => {
    renderPanel('missing');
    expect(screen.getByRole('complementary', { name: 'Skill details' })).toBeInTheDocument();
  });

  it("shows the skill's status, description, cost and related skills", () => {
    renderPanel('b');
    const panel = screen.getByRole('complementary', { name: 'b' });

    expect(within(panel).getByText('Available')).toBeInTheDocument();
    expect(within(panel).getByText('Second skill')).toBeInTheDocument();
    expect(within(panel).getByText('3')).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'a, Unlocked' })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'c, Locked' })).toBeInTheDocument();
  });

  it('says when a skill has no cost or related skills', () => {
    renderPanel('a');
    const panel = screen.getByRole('complementary', { name: 'a' });

    expect(within(panel).getAllByText('None')).toHaveLength(2);
    expect(within(panel).getByRole('button', { name: 'b, Available' })).toBeInTheDocument();
  });

  it('offers to unlock an available skill', async () => {
    const { onActivate, user } = renderPanel('b');
    await user.click(screen.getByRole('button', { name: 'Unlock' }));
    expect(onActivate).toHaveBeenCalledWith('b');
  });

  it('offers to re-lock an unlocked skill', async () => {
    const { onActivate, user } = renderPanel('a');
    await user.click(screen.getByRole('button', { name: 'Re-lock' }));
    expect(onActivate).toHaveBeenCalledWith('a');
  });

  it('says what a locked skill needs first, instead of offering to unlock it', () => {
    renderPanel('c');
    expect(screen.getByText('Unlock b first.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Unlock' })).toBeNull();
  });

  it('selects a related skill, and asks to edit or delete', async () => {
    const { onSelectSkill, onEdit, onDelete, user } = renderPanel('b');

    await user.click(screen.getByRole('button', { name: 'c, Locked' }));
    expect(onSelectSkill).toHaveBeenCalledWith('c');

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledWith('b');

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith('b');
  });

  it('asks to preview what a button would do while the pointer or focus is on it', async () => {
    const { onPreview, user } = renderPanel('b');
    const unlock = screen.getByRole('button', { name: 'Unlock' });
    const remove = screen.getByRole('button', { name: 'Delete' });

    await user.hover(unlock);
    expect(onPreview).toHaveBeenLastCalledWith('hover', { type: 'activate', id: 'b' });
    await user.hover(remove);
    expect(onPreview).toHaveBeenCalledWith('hover', null);
    expect(onPreview).toHaveBeenLastCalledWith('hover', { type: 'delete', id: 'b' });

    remove.focus();
    expect(onPreview).toHaveBeenLastCalledWith('focus', { type: 'delete', id: 'b' });
    remove.blur();
    expect(onPreview).toHaveBeenLastCalledWith('focus', null);
  });

  // The toggle is only shown on small screens, where the panel is a sheet. jsdom applies
  // no media queries, so here it is hidden as on a large screen, and found by its text.
  it('collapses to its heading, and opens again when another skill is selected', async () => {
    const props = {
      tree,
      onSelectSkill: vi.fn(),
      onActivate: vi.fn(),
      onPreview: vi.fn(),
      onEdit: vi.fn(),
      onDelete: vi.fn(),
    };
    const user = userEvent.setup();
    const { rerender } = render(<SkillDetailsPanel {...props} selectedId="b" />);
    const panel = screen.getByRole('complementary', { name: 'b' });
    const toggle = toggleButton();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(panel).toHaveAttribute('data-collapsed');
    // The skill's name stays in view.
    expect(screen.getByRole('heading', { name: 'b' })).toBeInTheDocument();

    rerender(<SkillDetailsPanel {...props} selectedId="c" />);
    expect(toggleButton()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('complementary', { name: 'c' })).not.toHaveAttribute('data-collapsed');
  });
});
