import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Skill } from '../../domain/types';
import { buildTree } from '../../test/treeBuilders';
import { SkillForm } from './SkillForm';

// a → b, and c on its own.
const tree = buildTree({ skills: ['a', 'b', 'c'], edges: [['a', 'b']] });

function renderForm(skill?: Skill) {
  const onSubmit = vi.fn();
  const onCancel = vi.fn();
  const user = userEvent.setup();
  render(<SkillForm tree={tree} skill={skill} onSubmit={onSubmit} onCancel={onCancel} />);
  return { onSubmit, onCancel, user };
}

describe('SkillForm', () => {
  it('creates a skill with its details and prerequisites', async () => {
    const { onSubmit, user } = renderForm();
    expect(screen.getByRole('dialog', { name: 'Add skill' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveFocus();

    await user.type(screen.getByLabelText('Name'), ' Skill D ');
    await user.type(screen.getByLabelText('Description (optional)'), 'Fourth skill');
    await user.type(screen.getByLabelText('Cost (optional)'), '2');
    await user.click(screen.getByRole('checkbox', { name: 'b' }));
    await user.click(screen.getByRole('checkbox', { name: 'a' }));
    await user.click(screen.getByRole('button', { name: 'Add skill' }));

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Skill D',
      description: 'Fourth skill',
      cost: 2,
      prerequisiteIds: ['b', 'a'],
    });
  });

  it('edits a skill, starting from its current values', async () => {
    const { onSubmit, user } = renderForm({ ...tree.skills.b!, cost: 1 });
    expect(screen.getByRole('dialog', { name: 'Edit skill' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('b');
    expect(screen.getByLabelText('Cost (optional)')).toHaveValue('1');
    expect(screen.getByRole('checkbox', { name: 'a' })).toBeChecked();

    await user.clear(screen.getByLabelText('Cost (optional)'));
    await user.click(screen.getByRole('checkbox', { name: 'a' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(onSubmit).toHaveBeenCalledWith({ name: 'b', prerequisiteIds: [] });
  });

  it('blocks prerequisites that would create a cycle, and says why', () => {
    renderForm(tree.skills.a);

    const blocked = screen.getByRole('checkbox', { name: 'b' });
    expect(blocked).toBeDisabled();
    expect(blocked).toHaveAccessibleDescription(
      'Skills that already need this one can’t be its prerequisites.',
    );
    expect(screen.getByRole('checkbox', { name: 'c' })).toBeEnabled();
    expect(screen.queryByRole('checkbox', { name: 'a' })).toBeNull();
  });

  it('reports problems next to their fields and focuses the first one', async () => {
    const { onSubmit, user } = renderForm();
    await user.type(screen.getByLabelText('Cost (optional)'), 'two');
    await user.click(screen.getByRole('button', { name: 'Add skill' }));

    const name = screen.getByLabelText('Name');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(name).toHaveFocus();
    expect(name).toBeInvalid();
    expect(name).toHaveAccessibleDescription('Enter a name. 0 of 24 characters');
    expect(screen.getByLabelText('Cost (optional)')).toHaveAccessibleDescription(
      'Enter a whole number from 0 to 999, or leave it empty.',
    );
  });

  it('updates messages as the user fixes them', async () => {
    const { user } = renderForm();
    await user.click(screen.getByRole('button', { name: 'Add skill' }));
    expect(screen.getByText('Enter a name.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Name'), 'a');
    expect(screen.getByText('Another skill already has this name.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Name'), 'x');
    expect(screen.getByLabelText('Name')).toBeValid();
  });

  it('says so when there are no other skills', () => {
    render(<SkillForm tree={buildTree({ skills: [] })} onSubmit={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText('There are no other skills yet.')).toBeInTheDocument();
  });

  it('cancels', async () => {
    const { onCancel, user } = renderForm();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
