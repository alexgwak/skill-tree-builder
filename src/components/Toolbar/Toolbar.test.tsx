import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Toolbar } from './Toolbar';

describe('Toolbar', () => {
  it('names the app for screen readers', () => {
    render(<Toolbar onAddSkill={() => {}} mode="edit" onModeChange={() => {}} />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Skill Tree Builder' }),
    ).toBeInTheDocument();
  });

  it('has icon buttons, named for screen readers and in a tooltip', async () => {
    const user = userEvent.setup();
    const onAddSkill = vi.fn();
    render(<Toolbar onAddSkill={onAddSkill} mode="edit" onModeChange={() => {}} />);

    await user.tab(); // The mode switch comes first.
    await user.tab();
    expect(screen.getByRole('button', { name: 'Add skill' })).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Add skill');
    await user.keyboard('{Enter}');
    expect(onAddSkill).toHaveBeenCalledOnce();

    await user.tab();
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Settings');
  });

  it('switches mode with its control and with its shortcut', async () => {
    const user = userEvent.setup();
    const onModeChange = vi.fn();
    render(<Toolbar onAddSkill={() => {}} mode="edit" onModeChange={onModeChange} />);
    expect(screen.getByRole('radio', { name: 'Edit' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Play' }));
    expect(onModeChange).toHaveBeenLastCalledWith('play');

    await user.keyboard('m');
    expect(onModeChange).toHaveBeenCalledTimes(2);
    expect(onModeChange).toHaveBeenLastCalledWith('play');
  });

  it('shows the search it is given', () => {
    render(
      <Toolbar
        onAddSkill={() => {}}
        mode="edit"
        onModeChange={() => {}}
        search={<input aria-label="Search skills" />}
      />,
    );
    expect(screen.getByRole('textbox', { name: 'Search skills' })).toBeInTheDocument();
  });
});
