import { ReactFlow } from '@xyflow/react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { SkillStatus } from '../../domain/types';
import { SkillNode, type SkillFlowNode, type SkillNodeData } from './SkillNode';

const nodeTypes = { skill: SkillNode };

/** Renders one skill node inside a real React Flow, which nodes need to render. */
function renderNode(status: SkillStatus, extra: Partial<SkillNodeData> = {}) {
  const node: SkillFlowNode = {
    id: 'a',
    type: 'skill',
    position: { x: 0, y: 0 },
    data: { name: 'Skill A', status, ...extra },
  };
  return render(
    <div style={{ width: 400, height: 400 }}>
      <ReactFlow nodes={[node]} nodeTypes={nodeTypes} />
    </div>,
  );
}

describe('SkillNode', () => {
  it.each([
    ['locked', 'Locked', 'lock'],
    ['available', 'Available', 'unlock'],
    ['unlocked', 'Unlocked', 'check'],
  ] as const)('shows a %s skill with its name, status text and icon', (status, label, iconName) => {
    const { container } = renderNode(status);
    const node = container.querySelector(`[data-status="${status}"]`);

    expect(node).toHaveTextContent(`Skill A${label}`);
    expect(node?.querySelector('svg')).toHaveAttribute('data-icon', iconName);
  });

  it('has a handle to connect from and one to connect to', () => {
    const { container } = renderNode('available');
    expect(container.querySelectorAll('.react-flow__handle.source')).toHaveLength(1);
    expect(container.querySelectorAll('.react-flow__handle.target')).toHaveLength(1);
  });

  it('describes a playing effect for the stylesheet, with its delay', () => {
    const { container } = renderNode('locked', {
      effect: { name: 'relocked', delayMs: 160, key: 1 },
    });
    const node = container.querySelector<HTMLElement>('[data-status]');
    expect(node).toHaveAttribute('data-effect', 'relocked');
    expect(node?.style.getPropertyValue('--effect-delay')).toBe('160ms');
  });

  it('keeps the icon out of the accessible text', () => {
    renderNode('available');
    expect(screen.queryByRole('img')).toBeNull();
  });
});
