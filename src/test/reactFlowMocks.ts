/**
 * jsdom has no layout engine, so it lacks APIs that React Flow uses to measure and
 * transform the canvas. These stand-ins follow React Flow's testing guide: every element
 * reports a small fixed size, which is enough for nodes to render.
 */
export function mockReactFlowEnvironment(): void {
  class ResizeObserver {
    private readonly callback: ResizeObserverCallback;
    private readonly targets = new Set<Element>();

    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
    }

    // Like a real browser, report sizes after the current work finishes, not during
    // observe(): React Flow only accepts sizes once the canvas element is registered.
    // Elements that are no longer observed, or no longer in the page, are skipped.
    observe(target: Element) {
      this.targets.add(target);
      queueMicrotask(() => {
        if (this.targets.has(target) && target.isConnected) {
          this.callback(
            [{ target, contentRect: { width: 100, height: 100 } } as ResizeObserverEntry],
            this,
          );
        }
      });
    }

    unobserve(target: Element) {
      this.targets.delete(target);
    }

    disconnect() {
      this.targets.clear();
    }
  }

  class DOMMatrixReadOnly {
    m22: number;

    constructor(transform?: string) {
      const scale = /scale\(([\d.]+)\)/.exec(transform ?? '')?.[1];
      this.m22 = scale === undefined ? 1 : Number(scale);
    }
  }

  Object.assign(globalThis, { ResizeObserver, DOMMatrixReadOnly });

  Object.defineProperties(HTMLElement.prototype, {
    offsetHeight: {
      configurable: true,
      get(this: HTMLElement) {
        return parseFloat(this.style.height) || 1;
      },
    },
    offsetWidth: {
      configurable: true,
      get(this: HTMLElement) {
        return parseFloat(this.style.width) || 1;
      },
    },
  });

  Object.assign(SVGElement.prototype, {
    getBBox: () => ({ x: 0, y: 0, width: 0, height: 0 }),
  });
}
