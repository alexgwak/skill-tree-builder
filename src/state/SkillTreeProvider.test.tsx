import { act, render, renderHook, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { treeActions } from '../domain/actions';
import { TREE_KEY, saveTree } from '../domain/persistence';
import type { TreeState } from '../domain/types';
import { FeedbackProvider } from '../feedback/FeedbackProvider';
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
      <ul aria-label="Skills">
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

/** The skills the probe lists. */
const skillItems = () =>
  within(screen.getByRole('list', { name: 'Skills' })).queryAllByRole('listitem');

function renderProvider(startingTree?: TreeState) {
  return render(
    <FeedbackProvider>
      <SkillTreeProvider startingTree={startingTree}>
        <TreeProbe />
      </SkillTreeProvider>
    </FeedbackProvider>,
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
  describe('with a starting tree', () => {
    const starting = buildTree({ skills: ['x', 'y'], unlocked: ['x'] });
    const names = () => skillItems().map((item) => item.textContent);

    it('starts a first visit from it', () => {
      renderProvider(starting);
      expect(names()).toEqual(['x: unlocked', 'y: not unlocked']);
    });

    it('prefers a saved tree, even an empty one', () => {
      saveTree(buildTree({ skills: [] }));
      renderProvider(starting);
      expect(names()).toEqual([]);
    });

    it('starts empty when the saved tree can’t be read, so it isn’t mistaken for it', () => {
      localStorage.setItem(TREE_KEY, 'not a tree');
      renderProvider(starting);
      expect(names()).toEqual([]);
    });
  });

  it('starts from the saved tree', () => {
    saveTree(buildTree({ skills: ['a', 'b'] }));
    renderProvider();
    expect(skillItems().map((item) => item.textContent)).toEqual([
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
    expect(skillItems()).toEqual([]);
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

  it('says when the saved tree could not be read', () => {
    localStorage.setItem(TREE_KEY, '{not json');
    renderProvider();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'The saved skill tree couldn’t be read, so a new tree was started.',
    );
  });

  it('says when the saved tree had to be repaired', () => {
    // An edge to a skill that doesn't exist is dropped.
    saveTree({
      ...buildTree({ skills: ['a'] }),
      prerequisites: [{ id: 'x', source: 'a', target: 'b' }],
    });
    renderProvider();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Parts of the saved skill tree were invalid and have been repaired.',
    );
  });

  it('says when a change could not be saved', () => {
    vi.useFakeTimers();
    saveTree(buildTree({ skills: ['a'] }));
    renderProvider();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage is full', 'QuotaExceededError');
    });

    act(() => {
      screen.getByRole('button', { name: 'Unlock a' }).click();
    });
    advanceTimers(SAVE_DELAY_MS);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Changes couldn’t be saved: the browser’s storage is full or blocked.',
    );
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
