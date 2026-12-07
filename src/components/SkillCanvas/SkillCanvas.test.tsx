import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadTree, saveTree } from '../../domain/persistence';
import type { SkillId } from '../../domain/types';
import { SkillTreeProvider } from '../../state/SkillTreeProvider';
import { SAVE_DELAY_MS } from '../../state/usePersistentReducer';
import { buildTree } from '../../test/treeBuilders';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { SkillCanvas } from './SkillCanvas';

/** The canvas with its selection held in state, as the editor holds it. */
function CanvasWithSelection() {
  const [selectedId, setSelectedId] = useState<SkillId | null>(null);
  return (
    <SkillCanvas
      selectedId={selectedId}
      onSelectedIdChange={setSelectedId}
      onDeleteRequest={() => {}}
    />
  );
}

function renderCanvas() {
  return render(
    <ThemeProvider>
      <SkillTreeProvider>
        <CanvasWithSelection />
      </SkillTreeProvider>
    </ThemeProvider>,
  );
}

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
});

describe('SkillCanvas', () => {
  it('shows every skill as a node named with its status', async () => {
    // a → b, with a unlocked; c on its own.
    saveTree(buildTree({ skills: ['a', 'b', 'c'], edges: [['a', 'b']], unlocked: ['a'] }));
    renderCanvas();

    expect(screen.getByRole('application', { name: 'Skill tree' })).toBeInTheDocument();
    // Nodes stay hidden until React Flow has measured them.
    expect(await screen.findByRole('group', { name: 'a, Unlocked' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'b, Available' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'c, Available' })).toBeInTheDocument();
  });

  it('selects one skill at a time', async () => {
    const user = userEvent.setup();
    saveTree(buildTree({ skills: ['a', 'b'] }));
    renderCanvas();
    const a = await screen.findByRole('group', { name: 'a, Available' });
    const b = screen.getByRole('group', { name: 'b, Available' });

    act(() => {
      a.focus();
    });
    await user.keyboard('{Enter}');
    expect(a).toHaveClass('selected');

    act(() => {
      b.focus();
    });
    await user.keyboard('{Enter}');
    expect(b).toHaveClass('selected');
    expect(a).not.toHaveClass('selected');
  });

  it('shows an empty canvas when there are no skills', () => {
    renderCanvas();
    expect(screen.getByRole('application', { name: 'Skill tree' })).toBeInTheDocument();
    expect(screen.queryAllByRole('group')).toEqual([]);
  });

  it('selects a skill and moves it with the keyboard, saving its new position', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
    saveTree(buildTree({ skills: ['a'] }));
    renderCanvas();

    const node = await screen.findByRole('group', { name: 'a, Available' });
    // Keyboard only: focus the node, select it with Enter, then move it.
    act(() => {
      node.focus();
    });
    await user.keyboard('{Enter}{ArrowRight}');
    act(() => {
      vi.advanceTimersByTime(SAVE_DELAY_MS);
    });

    const saved = loadTree();
    expect(saved.status === 'loaded' && saved.tree.skills.a?.position.x).toBeGreaterThan(0);
  });
});
