import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Toolbar } from './Toolbar';

function renderToolbar(unlocked: number, total: number) {
  return render(<Toolbar onAddSkill={() => {}} progress={{ unlocked, total }} />);
}

/** The progress line. Its text is split across elements, so it is matched as a whole. */
const progressLine = () =>
  screen.getByText(
    (_, element) => element?.tagName === 'P' && /unlocked$/.test(element.textContent ?? ''),
  );

describe('Toolbar', () => {
  it('shows how many skills are unlocked', () => {
    renderToolbar(2, 5);
    expect(progressLine()).toHaveTextContent('2 of 5 skills unlocked');
  });

  it('celebrates when every skill is unlocked', () => {
    renderToolbar(1, 1);
    const progress = progressLine();
    expect(progress).toHaveTextContent('1 of 1 skill unlocked');
    expect(progress).toHaveAttribute('data-complete');
  });

  it('shows no progress for an empty tree', () => {
    renderToolbar(0, 0);
    expect(screen.queryByText(/unlocked/)).toBeNull();
  });
});
