import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { treeActions } from '../domain/actions';
import { TREE_KEY, saveTree } from '../domain/persistence';
import { buildTree } from '../test/treeBuilders';
import { SkillTreeProvider } from './SkillTreeProvider';
import { SAVE_DELAY_MS } from './usePersistentReducer';
import { useSkillTree, useSkillTreeDispatch } from './useSkillTree';

/** Lists the tree's skills and offers a button that unlocks skill `a`. */
function TreeProbe() {
  const tree = useSkillTree();
  const dispatch = useSkillTreeDispatch();
  return (
    <>
      <ul>
        {Object.values(tree.skills).map((skill) => (
          <li key={skill.id}>
            {skill.name}: {skill.unlocked ? 'unlocked' : 'not unlocked'}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => dispatch(treeActions.unlockSkill('a'))}>
        Unlock a
      </button>
    </>
  );
}

function renderProvider() {
  return render(
    <SkillTreeProvider>
      <TreeProbe />
    </SkillTreeProvider>,
  );
}

/** Moves fake time forward, letting React apply any updates. */
function advanceTimers(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('SkillTreeProvider', () => {
  it('starts from the saved tree', () => {
    saveTree(buildTree({ skills: ['a', 'b'] }));
    renderProvider();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'a: not unlocked',
      'b: not unlocked',
    ]);
  });

  it.each([
    ['nothing is saved', null],
    ['the saved data is invalid', '{not json'],
  ])('starts empty when %s', (_case, raw) => {
    if (raw !== null) {
      localStorage.setItem(TREE_KEY, raw);
    }
    renderProvider();
    expect(screen.queryAllByRole('listitem')).toEqual([]);
  });

  it('applies actions and saves the result', () => {
    vi.useFakeTimers();
    saveTree(buildTree({ skills: ['a'] }));
    renderProvider();

    act(() => {
      screen.getByRole('button', { name: 'Unlock a' }).click();
    });
    expect(screen.getByText('a: unlocked')).toBeInTheDocument();

    advanceTimers(SAVE_DELAY_MS);
    const saved = JSON.parse(localStorage.getItem(TREE_KEY)!) as {
      skills: Record<string, { unlocked: boolean }>;
    };
    expect(saved.skills.a?.unlocked).toBe(true);
  });
});

describe('useSkillTree and useSkillTreeDispatch', () => {
  it('throw outside a SkillTreeProvider', () => {
    // React logs the thrown error; keep the test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(useSkillTree)).toThrow(
      'useSkillTree must be used inside a SkillTreeProvider',
    );
    expect(() => renderHook(useSkillTreeDispatch)).toThrow(
      'useSkillTreeDispatch must be used inside a SkillTreeProvider',
    );
  });
});
