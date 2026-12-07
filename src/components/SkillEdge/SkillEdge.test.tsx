import { Position, type EdgeProps } from '@xyflow/react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SkillEdge, type SkillEdgeData, type SkillFlowEdge } from './SkillEdge';

/**
 * Renders the edge on its own. It only draws a path from the coordinates React Flow
 * gives it, so it doesn't need a full flow (which can't lay out edges in jsdom anyway).
 */
function renderEdge(data?: SkillEdgeData) {
  const props = {
    id: 'a->b',
    source: 'a',
    target: 'b',
    sourceX: 0,
    sourceY: 0,
    targetX: 0,
    targetY: 200,
    sourcePosition: Position.Bottom,
    targetPosition: Position.Top,
    markerEnd: 'url(#arrow)',
    data,
  } as EdgeProps<SkillFlowEdge>;
  const { container } = render(
    <svg>
      <SkillEdge {...props} />
    </svg>,
  );
  return container.querySelector('.react-flow__edge-path');
}

describe('SkillEdge', () => {
  it('draws a curve from source to target, ending in the arrow', () => {
    const path = renderEdge({ state: 'default' });
    expect(path?.getAttribute('d')).toMatch(/^M0,0 C/);
    expect(path).toHaveAttribute('marker-end', 'url(#arrow)');
  });

  it('describes its state for the stylesheet', () => {
    expect(renderEdge({ state: 'unlocked' })).toHaveAttribute('data-state', 'unlocked');
  });

  it('falls back to the default state without data', () => {
    expect(renderEdge()).toHaveAttribute('data-state', 'default');
  });
});
