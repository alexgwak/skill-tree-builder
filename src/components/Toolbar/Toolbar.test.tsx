import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Toolbar } from './Toolbar';

describe('Toolbar', () => {
  it('names the app for screen readers', () => {
    render(<Toolbar onAddSkill={() => {}} />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Skill Tree Builder' }),
    ).toBeInTheDocument();
  });

  it('has icon buttons, named for screen readers and in a tooltip', async () => {
    const user = userEvent.setup();
    const onAddSkill = vi.fn();
    render(<Toolbar onAddSkill={onAddSkill} />);

    await user.tab();
    expect(screen.getByRole('button', { name: 'Add skill' })).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Add skill');
    await user.keyboard('{Enter}');
    expect(onAddSkill).toHaveBeenCalledOnce();

    await user.tab();
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Settings');
  });

  it('shows the search it is given', () => {
    render(<Toolbar onAddSkill={() => {}} search={<input aria-label="Search skills" />} />);
    expect(screen.getByRole('textbox', { name: 'Search skills' })).toBeInTheDocument();
  });
});
