import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders the heading and the skill tree canvas', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Skill Tree Builder' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('application', { name: 'Skill tree' })).toBeInTheDocument();
  });
});
