import { ReactFlowProvider } from '@xyflow/react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadTree, saveTree } from '../../domain/persistence';
import type { PreviewIntent } from '../../domain/preview';
import { searchSkills, type SearchResult } from '../../domain/search';
import type { SkillId } from '../../domain/types';
import { FeedbackProvider } from '../../feedback/FeedbackProvider';
import { SkillTreeProvider } from '../../state/SkillTreeProvider';
import { SAVE_DELAY_MS } from '../../state/usePersistentReducer';
import { buildTree } from '../../test/treeBuilders';
import { ThemeProvider } from '../../theme/ThemeProvider';
import type { EditorMode } from '../SkillEditor/useEditorMode';
import { SkillCanvas, type SkillCanvasProps } from './SkillCanvas';

type HarnessProps = Pick<
  SkillCanvasProps,
  'mode' | 'onActivate' | 'onEditRequest' | 'onDeleteRequest' | 'preview' | 'onPreview' | 'search'
>;

/** The canvas with its selection held in state, as the editor holds it. */
function CanvasWithSelection(props: HarnessProps) {
  const [selectedId, setSelectedId] = useState<SkillId | null>(null);
  return (
    <SkillCanvas
      selectedId={selectedId}
      onSelectedIdChange={setSelectedId}
      onPreviewDismiss={() => {}}
      showMatchesOnly={false}
      {...props}
    />
  );
}

function renderCanvas(
  preview: PreviewIntent | null = null,
  search: SearchResult | null = null,
  mode: EditorMode = 'play',
) {
  const onActivate = vi.fn();
  const onEditRequest = vi.fn();
  const onDeleteRequest = vi.fn();
  const onPreview = vi.fn();
  render(
    <ThemeProvider>
      <FeedbackProvider>
        <SkillTreeProvider>
          <ReactFlowProvider>
            <CanvasWithSelection
              mode={mode}
              onActivate={onActivate}
              onEditRequest={onEditRequest}
              onDeleteRequest={onDeleteRequest}
              preview={preview}
              onPreview={onPreview}
              search={search}
            />
          </ReactFlowProvider>
        </SkillTreeProvider>
      </FeedbackProvider>
    </ThemeProvider>,
  );
  return { onActivate, onEditRequest, onDeleteRequest, onPreview };
}

function focus(element: HTMLElement) {
  act(() => {
    element.focus();
  });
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

  it('describes each skill to screen readers: its progress, consequences and keys', async () => {
    // a → b, with a unlocked.
    saveTree(buildTree({ skills: ['a', 'b'], edges: [['a', 'b']], unlocked: ['a'] }));
    renderCanvas();

    const keys = 'Enter or Space: Unlock or re-lock.';
    expect(await screen.findByRole('group', { name: 'a, Unlocked' })).toHaveAccessibleDescription(
      `No prerequisites. ${keys}`,
    );
    expect(screen.getByRole('group', { name: 'b, Available' })).toHaveAccessibleDescription(
      `1 of 1 prerequisite unlocked. ${keys}`,
    );
  });

  it('in Edit mode, selects the focused skill, one at a time', async () => {
    saveTree(buildTree({ skills: ['a', 'b'] }));
    const { onActivate } = renderCanvas(null, null, 'edit');
    const a = await screen.findByRole('group', { name: 'a, Available' });
    const b = screen.getByRole('group', { name: 'b, Available' });

    focus(a);
    expect(a).toHaveClass('selected');

    focus(b);
    expect(b).toHaveClass('selected');
    expect(a).not.toHaveClass('selected');
    // Moving focus only selects; it never acts.
    expect(onActivate).not.toHaveBeenCalled();
  });

  it('acts on a skill with Enter or Space, once per key press', async () => {
    const user = userEvent.setup();
    saveTree(buildTree({ skills: ['a'] }));
    const { onActivate } = renderCanvas();
    focus(await screen.findByRole('group', { name: 'a, Available' }));

    await user.keyboard('{Enter}');
    await user.keyboard('[Space]');
    expect(onActivate).toHaveBeenCalledTimes(2);
    expect(onActivate).toHaveBeenCalledWith('a');

    // Holding a key down repeats it; only the first press counts.
    await user.keyboard('{Enter>3/}');
    expect(onActivate).toHaveBeenCalledTimes(3);
  });

  // Clicks are sent directly: user-event's full pointer sequence also starts React Flow's
  // drag handling, which can't run in jsdom.
  it('in Play mode, acts on a skill when it is clicked, and lets go of it', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { onActivate } = renderCanvas();
    const node = await screen.findByRole('group', { name: 'a, Available' });

    focus(node);
    fireEvent.click(node);
    expect(onActivate).toHaveBeenCalledExactlyOnceWith('a');
    // Nothing is ever selected in Play mode.
    expect(node).not.toHaveClass('selected');
  });

  describe('on touch, in Play mode', () => {
    async function touchCanvas() {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      saveTree(buildTree({ skills: ['a'] }));
      const { onActivate } = renderCanvas();
      const node = await screen.findByRole('group', { name: 'a, Available' });
      return { onActivate, node };
    }

    afterEach(() => {
      vi.useRealTimers();
    });

    it('a tap acts on the skill, and shows its details', async () => {
      const { onActivate, node } = await touchCanvas();
      fireEvent.pointerDown(node, { pointerType: 'touch', clientX: 10, clientY: 10 });
      fireEvent.pointerUp(node, { pointerType: 'touch', clientX: 10, clientY: 10 });
      fireEvent.click(node);

      expect(onActivate).toHaveBeenCalledExactlyOnceWith('a');
      expect(await screen.findByRole('tooltip')).toHaveTextContent('a');
    });

    it('a press and hold shows the details without acting', async () => {
      const { onActivate, node } = await touchCanvas();
      fireEvent.pointerDown(node, { pointerType: 'touch', clientX: 10, clientY: 10 });
      expect(screen.queryByRole('tooltip')).toBeNull();

      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(await screen.findByRole('tooltip')).toHaveTextContent('a');

      // Lifting the finger sends a click, which isn't a tap.
      fireEvent.pointerUp(node, { pointerType: 'touch', clientX: 10, clientY: 10 });
      fireEvent.click(node);
      expect(onActivate).not.toHaveBeenCalled();
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
    });

    it('a finger that moves is panning, not holding', async () => {
      const { node } = await touchCanvas();
      fireEvent.pointerDown(node, { pointerType: 'touch', clientX: 10, clientY: 10 });
      fireEvent.pointerMove(node, { pointerType: 'touch', clientX: 40, clientY: 30 });
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('a press anywhere else puts the details away', async () => {
      const { node } = await touchCanvas();
      fireEvent.pointerDown(node, { pointerType: 'touch', clientX: 10, clientY: 10 });
      fireEvent.click(node);
      expect(await screen.findByRole('tooltip')).toBeInTheDocument();

      fireEvent.pointerDown(document.querySelector('.react-flow__pane')!, { pointerType: 'touch' });
      // The card is told to close. (It stays in the page here while it waits for a closing
      // animation that this test environment never finishes.)
      expect(screen.getByRole('tooltip').closest('[data-state]')).toHaveAttribute(
        'data-state',
        'closed',
      );
    });
  });

  it('in Edit mode, a click selects the skill and does nothing else', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { onActivate, onPreview } = renderCanvas(null, null, 'edit');
    const node = await screen.findByRole('group', { name: 'a, Available' });

    fireEvent.mouseEnter(node);
    focus(node);
    fireEvent.click(node);
    expect(node).toHaveClass('selected');
    expect(onActivate).not.toHaveBeenCalled();
    // Nothing would change, so there is nothing to preview.
    expect(onPreview).not.toHaveBeenCalled();
  });

  it('in Edit mode, asks to edit with Enter or Space and to delete with Delete', async () => {
    const user = userEvent.setup();
    saveTree(buildTree({ skills: ['a'] }));
    const { onActivate, onEditRequest, onDeleteRequest } = renderCanvas(null, null, 'edit');
    focus(await screen.findByRole('group', { name: 'a, Available' }));

    await user.keyboard('{Enter}');
    expect(onEditRequest).toHaveBeenCalledExactlyOnceWith('a');
    await user.keyboard('{Delete}');
    expect(onDeleteRequest).toHaveBeenCalledExactlyOnceWith('a');
    expect(onActivate).not.toHaveBeenCalled();
  });

  it('in Play mode, never asks to edit or delete', async () => {
    const user = userEvent.setup();
    saveTree(buildTree({ skills: ['a'] }));
    const { onEditRequest, onDeleteRequest } = renderCanvas();
    focus(await screen.findByRole('group', { name: 'a, Available' }));

    await user.keyboard('{Delete}');
    expect(onDeleteRequest).not.toHaveBeenCalled();
    expect(onEditRequest).not.toHaveBeenCalled();
  });

  it('has its own zoom and fit buttons, each named and with its shortcut', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    renderCanvas();
    await screen.findByRole('group', { name: 'a, Available' });

    for (const [name, key] of [
      ['Zoom in', '+'],
      ['Zoom out', '-'],
      ['Fit view', 'F'],
    ]) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-keyshortcuts', key);
    }
  });

  it('shows an empty canvas when there are no skills', () => {
    renderCanvas();
    expect(screen.getByRole('application', { name: 'Skill tree' })).toBeInTheDocument();
    expect(screen.queryAllByRole('group')).toEqual([]);
  });

  it('asks to preview the action of the skill under the pointer or focus', async () => {
    saveTree(buildTree({ skills: ['a'] }));
    const { onPreview } = renderCanvas();
    const node = await screen.findByRole('group', { name: 'a, Available' });

    fireEvent.mouseEnter(node);
    expect(onPreview).toHaveBeenLastCalledWith('hover', { type: 'activate', id: 'a' });
    fireEvent.mouseLeave(node);
    expect(onPreview).toHaveBeenLastCalledWith('hover', null);

    focus(node);
    expect(onPreview).toHaveBeenLastCalledWith('focus', { type: 'activate', id: 'a' });
    act(() => {
      node.blur();
    });
    expect(onPreview).toHaveBeenLastCalledWith('focus', null);
  });

  it('shows the preview it is given on skills and edges', async () => {
    saveTree(buildTree({ skills: ['a', 'b'], edges: [['a', 'b']] }));
    renderCanvas({ type: 'delete', id: 'a' });
    const node = await screen.findByRole('group', { name: 'a, Available' });

    expect(node.querySelector('[data-preview="remove"] [data-icon="trash"]')).not.toBeNull();
    expect(document.querySelector('.react-flow__edge-path')).toHaveAttribute(
      'data-preview',
      'remove',
    );
  });

  it('shows the search on skills and edges, and tells screen readers which skills match', async () => {
    const tree = buildTree({ skills: ['a', 'b', 'c'], edges: [['a', 'b']] });
    saveTree(tree);
    renderCanvas(null, searchSkills(tree, 'b'));

    const b = await screen.findByRole('group', { name: 'b, Locked' });
    expect(b.querySelector('[data-search]')).toHaveAttribute('data-search', 'match');
    expect(b).toHaveAccessibleDescription(
      /^0 of 1 prerequisite unlocked\. Unlock a first\. Matches the search\. Enter/,
    );
    const c = screen.getByRole('group', { name: 'c, Available' });
    expect(c.querySelector('[data-search]')).toHaveAttribute('data-search', 'dimmed');
    expect(c).not.toHaveAccessibleDescription(/Matches the search/);
    expect(document.querySelector('.react-flow__edge-path')).toHaveAttribute(
      'data-search',
      'highlight',
    );
  });

  it('in Edit mode, selects a skill and moves it with the keyboard, saving its new position', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
    saveTree(buildTree({ skills: ['a'] }));
    renderCanvas(null, null, 'edit');

    const node = await screen.findByRole('group', { name: 'a, Available' });
    // Keyboard only: focusing the node selects it, then the arrow key moves it.
    focus(node);
    await user.keyboard('{ArrowRight}');
    act(() => {
      vi.advanceTimersByTime(SAVE_DELAY_MS);
    });

    const saved = loadTree();
    expect(saved.status === 'loaded' && saved.tree.skills.a?.position.x).toBeGreaterThan(0);
  });
});
