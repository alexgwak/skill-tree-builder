import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PreviewIntent } from '../../domain/preview';
import { PREVIEW_DELAY_MS, usePreview } from './usePreview';

const a: PreviewIntent = { type: 'activate', id: 'a' };
const b: PreviewIntent = { type: 'activate', id: 'b' };

function renderPreview(initial: PreviewIntent | null, immediate = false) {
  return renderHook(({ requested, immediate }) => usePreview(requested, immediate), {
    initialProps: { requested: initial, immediate },
  });
}

function wait(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('usePreview', () => {
  it('shows a preview only after the delay', () => {
    const { result } = renderPreview(a);
    expect(result.current.preview).toBeNull();
    wait(PREVIEW_DELAY_MS - 1);
    expect(result.current.preview).toBeNull();
    wait(1);
    expect(result.current.preview).toEqual(a);
  });

  it('hides straight away, and waits again for the next preview', () => {
    const { result, rerender } = renderPreview(a);
    wait(PREVIEW_DELAY_MS);

    rerender({ requested: null, immediate: false });
    expect(result.current.preview).toBeNull();

    rerender({ requested: b, immediate: false });
    expect(result.current.preview).toBeNull();
    wait(PREVIEW_DELAY_MS);
    expect(result.current.preview).toEqual(b);
  });

  it('shows an immediate preview without waiting', () => {
    const { result } = renderPreview(a, true);
    expect(result.current.preview).toEqual(a);
  });

  it('keeps a dismissed preview hidden until something else is asked for', () => {
    const { result, rerender } = renderPreview(a);
    wait(PREVIEW_DELAY_MS);
    act(() => {
      result.current.dismiss();
    });
    wait(PREVIEW_DELAY_MS);
    expect(result.current.preview).toBeNull();

    rerender({ requested: null, immediate: false });
    rerender({ requested: a, immediate: false });
    wait(PREVIEW_DELAY_MS);
    expect(result.current.preview).toEqual(a);
  });
});
