import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useEscapeLayer } from './escapeStack';

/** Two things that can be shown; each shows a button to open it, or its name while open. */
function Layers({ onUnhandled }: { onUnhandled?: () => void }) {
  const [panel, setPanel] = useState<string | null>(null);
  const [search, setSearch] = useState(false);
  useEscapeLayer(panel !== null, () => setPanel(null), panel);
  useEscapeLayer(search, () => setSearch(false));
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div onKeyDown={(event) => event.key === 'Escape' && onUnhandled?.()}>
      <button onClick={() => setPanel('a')}>Open A</button>
      <button onClick={() => setPanel('b')}>Open B</button>
      <button onClick={() => setSearch(true)}>Search</button>
      <output>{[panel && `panel ${panel}`, search && 'search'].filter(Boolean).join(', ')}</output>
    </div>
  );
}

const open = () => screen.getByRole('status').textContent;

describe('useEscapeLayer', () => {
  it('dismisses the latest thing first, one per press', async () => {
    const user = userEvent.setup();
    render(<Layers />);
    await user.click(screen.getByRole('button', { name: 'Open A' }));
    await user.click(screen.getByRole('button', { name: 'Search' }));

    await user.keyboard('{Escape}');
    expect(open()).toBe('panel a');
    await user.keyboard('{Escape}');
    expect(open()).toBe('');
  });

  it('follows the order things appeared in, not the order they are declared in', async () => {
    const user = userEvent.setup();
    render(<Layers />);
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await user.click(screen.getByRole('button', { name: 'Open A' }));

    await user.keyboard('{Escape}');
    expect(open()).toBe('search');
  });

  it('counts a renewed layer as the latest', async () => {
    const user = userEvent.setup();
    render(<Layers />);
    await user.click(screen.getByRole('button', { name: 'Open A' }));
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await user.click(screen.getByRole('button', { name: 'Open B' }));

    await user.keyboard('{Escape}');
    expect(open()).toBe('search');
  });

  it('keeps a handled Escape from anything else, and leaves an unhandled one alone', async () => {
    const user = userEvent.setup();
    const onUnhandled = vi.fn();
    render(<Layers onUnhandled={onUnhandled} />);
    await user.click(screen.getByRole('button', { name: 'Open A' }));

    await user.keyboard('{Escape}');
    expect(onUnhandled).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(onUnhandled).toHaveBeenCalledOnce();
  });

  it('leaves Escape to an open dialog', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Layers />
        <dialog open />
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Open A' }));

    await user.keyboard('{Escape}');
    expect(open()).toBe('panel a');
  });
});
