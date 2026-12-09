import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SearchBar } from './SearchBar';

/** The search bar with its state held as the editor holds it, counting matches in a list. */
function SearchHarness({ onSubmit = () => {} }: { onSubmit?: () => void }) {
  const [query, setQuery] = useState('');
  const [showMatchesOnly, setShowMatchesOnly] = useState(false);
  const names = ['a', 'ab', 'b'];
  const matchCount = query === '' ? null : names.filter((name) => name.includes(query)).length;
  return (
    <SearchBar
      query={query}
      onQueryChange={setQuery}
      matchCount={matchCount}
      onSubmit={onSubmit}
      showMatchesOnly={showMatchesOnly}
      onShowMatchesOnlyChange={setShowMatchesOnly}
    />
  );
}

describe('SearchBar', () => {
  it('shows how many skills match, described to screen readers on the field', async () => {
    const user = userEvent.setup();
    render(<SearchHarness />);
    const field = screen.getByRole('searchbox', { name: 'Search skills' });

    await user.type(field, 'a');
    expect(screen.getByText('2 matches')).toBeInTheDocument();
    expect(field).toHaveAccessibleDescription('2 matches');

    await user.type(field, 'b');
    expect(screen.getByText('1 match')).toBeInTheDocument();
    await user.type(field, 'x');
    expect(screen.getByText('No matches')).toBeInTheDocument();
  });

  it('goes to the first match with Enter', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SearchHarness onSubmit={onSubmit} />);
    await user.type(screen.getByRole('searchbox'), 'a{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('clears with Escape', async () => {
    const user = userEvent.setup();
    render(<SearchHarness />);
    const field = screen.getByRole('searchbox');
    await user.type(field, 'a{Escape}');

    expect(field).toHaveValue('');
    expect(screen.queryByText(/match/)).toBeNull();
  });

  it('leaves the field with Escape once it is empty', async () => {
    const user = userEvent.setup();
    render(<SearchHarness />);
    const field = screen.getByRole('searchbox');
    await user.type(field, 'a');

    await user.keyboard('{Escape}');
    expect(field).toHaveValue('');
    expect(field).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(field).not.toHaveFocus();
  });

  it('clears with its button, keeping focus in the field', async () => {
    const user = userEvent.setup();
    render(<SearchHarness />);
    const field = screen.getByRole('searchbox');
    await user.type(field, 'a');
    await user.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
  });

  it('offers to show matches only while searching', async () => {
    const user = userEvent.setup();
    render(<SearchHarness />);
    expect(screen.queryByRole('button', { name: 'Show matches only' })).toBeNull();

    await user.type(screen.getByRole('searchbox'), 'a');
    const filter = screen.getByRole('button', { name: 'Show matches only' });
    expect(filter).toHaveAttribute('aria-pressed', 'false');
    await user.click(filter);
    expect(filter).toHaveAttribute('aria-pressed', 'true');
  });
});
