import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Icon } from './Icon';

describe('Icon', () => {
  it('is hidden from screen readers when it has no label', () => {
    const { container } = render(<Icon name="lock" />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('data-icon', 'lock');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('is announced as an image when it has a label', () => {
    render(<Icon name="check" label="Unlocked" />);
    expect(screen.getByRole('img', { name: 'Unlocked' })).toBeInTheDocument();
  });

  it('uses the given size and class', () => {
    const { container } = render(<Icon name="unlock" size={24} className="status" />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('width', '24');
    expect(svg).toHaveAttribute('height', '24');
    expect(svg).toHaveClass('status');
  });
});
