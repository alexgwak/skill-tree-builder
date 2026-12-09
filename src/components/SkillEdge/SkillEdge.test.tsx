import { Position, ReactFlowProvider, type EdgeProps } from '@xyflow/react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SkillEdge, type SkillEdgeData, type SkillFlowEdge } from './SkillEdge';

/**
 * Renders the edge on its own. It only draws a path from the coordinates React Flow
 * gives it, so it doesn't need a full flow (which can't lay out edges in jsdom anyway),
 * only the provider its toolbar looks for.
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
    <ReactFlowProvider>
      <svg>
        <SkillEdge {...props} />
      </svg>
    </ReactFlowProvider>,
  );
  return container.querySelector('.react-flow__edge-path');
}

/** The copy of the curve that effects play on, if any. */
const overlay = () => document.querySelector('path[pathLength="100"]');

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

  it.each(['pulse', 'drawn'] as const)('plays a %s on a copy of the curve', (effect) => {
    const path = renderEdge({ state: 'unlocked', effect: { effect, key: 1 } });
    expect(path).toHaveAttribute('data-effect', effect);
    expect(overlay()).toHaveAttribute('data-effect', effect);
    expect(overlay()?.getAttribute('d')).toBe(path?.getAttribute('d'));
  });

  it('marks a refused edge on the edge itself', () => {
    const path = renderEdge({ state: 'default', effect: { effect: 'rejected', key: 1 } });
    expect(path).toHaveAttribute('data-effect', 'rejected');
    expect(overlay()).toBeNull();
  });
});
