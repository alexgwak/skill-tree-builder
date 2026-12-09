import { act, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useViewInsets } from './useViewInsets';

/** Each element reports the rectangle in its `data-rect` attribute: "left top width height". */
function rectOf(element: HTMLElement): DOMRect {
  const [x = 0, y = 0, width = 0, height = 0] = (element.dataset.rect ?? '').split(' ').map(Number);
  return new DOMRect(x, y, width, height);
}

let resize: () => void = () => {};

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return rectOf(this);
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Layout({ view }: { view: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const insets = useViewInsets(containerRef, viewRef);
  return (
    <div ref={containerRef} data-rect="0 0 1000 800">
      <div ref={viewRef} data-rect={view} />
      <output>{JSON.stringify(insets)}</output>
    </div>
  );
}

describe('useViewInsets', () => {
  it('measures how far each edge of the view is from the container’s', () => {
    render(<Layout view="12 70 668 718" />);
    expect(JSON.parse(screen.getByRole('status').textContent)).toEqual({
      top: 70,
      right: 320,
      bottom: 12,
      left: 12,
    });
  });

  it('measures again when something changes size', () => {
    const { container } = render(<Layout view="12 70 668 718" />);
    const view = container.querySelector<HTMLElement>('[data-rect="12 70 668 718"]')!;
    view.dataset.rect = '8 100 984 400';
    act(() => resize());
    expect(JSON.parse(screen.getByRole('status').textContent)).toEqual({
      top: 100,
      right: 8,
      bottom: 300,
      left: 8,
    });
  });

  it('rounds to whole pixels', () => {
    render(<Layout view="12.4 69.6 668 718" />);
    expect(JSON.parse(screen.getByRole('status').textContent)).toMatchObject({
      top: 70,
      left: 12,
    });
  });
});
