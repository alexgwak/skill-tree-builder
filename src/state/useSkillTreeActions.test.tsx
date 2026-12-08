import { act, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { saveTree } from '../domain/persistence';
import type { TreeState } from '../domain/types';
import { FeedbackProvider } from '../feedback/FeedbackProvider';
import { ToastOutlet } from '../feedback/Toasts';
import { buildTree } from '../test/treeBuilders';
import { SkillTreeProvider } from './SkillTreeProvider';
import { useSkillTree } from './useSkillTree';
import { useSkillTreeActions } from './useSkillTreeActions';

function wrapper({ children }: { children: ReactNode }) {
  return (
    <FeedbackProvider>
      <SkillTreeProvider>{children}</SkillTreeProvider>
      <ToastOutlet />
    </FeedbackProvider>
  );
}

/** The actions, and the tree they act on, starting from `tree`. */
function renderActions(tree: TreeState) {
  saveTree(tree);
  const { result } = renderHook(() => ({ actions: useSkillTreeActions(), tree: useSkillTree() }), {
    wrapper,
  });
  return {
    run: (action: (actions: ReturnType<typeof useSkillTreeActions>) => void) =>
      act(() => action(result.current.actions)),
    tree: () => result.current.tree,
  };
}

/** What screen readers last heard, politely or at once. */
const announced = () => screen.getByRole('status').textContent;
const alerted = () => screen.getByRole('alert').textContent;
/** The messages shown as toasts. */
const toasts = () =>
  screen.queryByRole('region', { name: 'Notifications' })?.querySelectorAll('p') ?? [];

afterEach(() => {
  localStorage.clear();
});

describe('useSkillTreeActions', () => {
  it('unlocks an available skill and says what it made available', () => {
    const { run, tree } = renderActions(buildTree({ skills: ['a', 'b'], edges: [['a', 'b']] }));
    run((actions) => actions.unlockSkill('a'));

    expect(tree().skills.a?.unlocked).toBe(true);
    expect(announced()).toBe('Unlocked a. b is now available.');
    expect(toasts()).toHaveLength(0);
  });

  it('refuses to unlock a locked skill, and says what it needs', () => {
    const { run, tree } = renderActions(buildTree({ skills: ['a', 'b'], edges: [['a', 'b']] }));
    run((actions) => actions.unlockSkill('b'));

    expect(tree().skills.b?.unlocked).toBe(false);
    expect(announced()).toBe('b is locked. Unlock a first.');
    expect(toasts()[0]).toHaveTextContent('b is locked. Unlock a first.');
  });

  it('re-locks a skill with everything after it', () => {
    const { run, tree } = renderActions(
      buildTree({ skills: ['a', 'b'], edges: [['a', 'b']], unlocked: ['a', 'b'] }),
    );
    run((actions) => actions.relockSkill('a'));

    expect(tree().skills.b?.unlocked).toBe(false);
    expect(announced()).toBe('Re-locked a and 1 skill that depends on it.');
  });

  it('adds, edits and deletes skills, announcing each', () => {
    const { run, tree } = renderActions(buildTree({ skills: [] }));
    let id = '';
    run((actions) => {
      id = actions.addSkill({ name: 'Skill A', position: { x: 0, y: 0 } }, []);
    });
    expect(announced()).toBe('Added Skill A.');

    run((actions) => actions.editSkill(id, { name: 'Skill B' }, []));
    expect(tree().skills[id]?.name).toBe('Skill B');
    expect(announced()).toBe('Saved Skill B.');

    run((actions) => actions.deleteSkill(id));
    expect(tree().skills).toEqual({});
    expect(announced()).toBe('Deleted Skill B.');
  });

  it('connects two skills', () => {
    const { run, tree } = renderActions(buildTree({ skills: ['a', 'b'] }));
    run((actions) => actions.connect('a', 'b'));

    expect(tree().prerequisites).toHaveLength(1);
    expect(announced()).toBe('a is now a prerequisite of b.');
  });

  it('explains a re-lock caused by a new prerequisite', () => {
    // b and its dependent c are unlocked; a is not.
    const { run, tree } = renderActions(
      buildTree({ skills: ['a', 'b', 'c'], edges: [['b', 'c']], unlocked: ['b', 'c'] }),
    );
    run((actions) => actions.connect('a', 'b'));

    expect(tree().skills.c?.unlocked).toBe(false);
    const message = 'b and 1 skill that depends on it were re-locked: a is now required.';
    expect(announced()).toBe(message);
    expect(toasts()[0]).toHaveTextContent(message);
  });

  it('explains a re-lock caused by editing a skill’s prerequisites', () => {
    const { run } = renderActions(buildTree({ skills: ['a', 'b'], unlocked: ['b'] }));
    run((actions) => actions.editSkill('b', { name: 'b' }, ['a']));

    expect(announced()).toBe('b was re-locked: a is now required.');
  });

  it('refuses a connection that would close a loop, and says why', () => {
    const { run, tree } = renderActions(buildTree({ skills: ['a', 'b'], edges: [['a', 'b']] }));
    run((actions) => actions.connect('b', 'a'));

    expect(tree().prerequisites).toHaveLength(1);
    const message = 'Can’t make b a prerequisite of a: b already depends on a.';
    expect(alerted()).toBe(message);
    expect(toasts()[0]).toHaveTextContent(message);
  });

  it('refuses a connection that already exists', () => {
    const { run } = renderActions(buildTree({ skills: ['a', 'b'], edges: [['a', 'b']] }));
    run((actions) => actions.connect('a', 'b'));
    expect(announced()).toBe('a is already a prerequisite of b.');
  });

  it('runs several actions in a row, each from where the last one left the tree', () => {
    const { run, tree } = renderActions(buildTree({ skills: ['a', 'b'], edges: [['a', 'b']] }));
    run((actions) => {
      actions.unlockSkill('a');
      actions.unlockSkill('b');
    });

    expect(tree().skills.b?.unlocked).toBe(true);
    expect(announced()).toBe('Unlocked b. Every skill is unlocked!');
  });
});
