import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_DELAY_MS, usePersistentReducer } from './usePersistentReducer';

type Action = 'increment' | 'nothing';

const counter = (state: number, action: Action) => (action === 'increment' ? state + 1 : state);

function renderCounter() {
  const save = vi.fn<(state: number) => void>();
  const hook = renderHook(() => usePersistentReducer(counter, () => 0, save));
  const dispatch = (action: Action) => act(() => hook.result.current[1](action));
  return { ...hook, save, dispatch };
}

function setVisibility(state: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

/** Moves fake time forward, letting React apply any updates. */
function advanceTimers(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('usePersistentReducer', () => {
  it('starts from the initial state without saving it', () => {
    const { result, save } = renderCounter();
    advanceTimers(SAVE_DELAY_MS * 2);

    expect(result.current[0]).toBe(0);
    expect(save).not.toHaveBeenCalled();
  });

  it('saves once, after changes stop for the delay', () => {
    const { save, dispatch } = renderCounter();
    dispatch('increment');
    advanceTimers(SAVE_DELAY_MS - 1);
    dispatch('increment');
    advanceTimers(SAVE_DELAY_MS - 1);
    expect(save).not.toHaveBeenCalled();

    advanceTimers(1);
    expect(save).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledWith(2);
  });

  it('does not save when an action changes nothing', () => {
    const { save, dispatch } = renderCounter();
    dispatch('nothing');
    advanceTimers(SAVE_DELAY_MS);
    expect(save).not.toHaveBeenCalled();
  });

  it('saves a pending change straight away when the page is hidden, and only once', () => {
    const { save, dispatch } = renderCounter();
    dispatch('increment');

    setVisibility('hidden');
    expect(save).toHaveBeenCalledWith(1);

    advanceTimers(SAVE_DELAY_MS);
    expect(save).toHaveBeenCalledOnce();
  });

  it('ignores the page becoming visible', () => {
    const { save, dispatch } = renderCounter();
    dispatch('increment');
    setVisibility('visible');
    expect(save).not.toHaveBeenCalled();
  });

  it('saves a pending change when the page is closed', () => {
    const { save, dispatch } = renderCounter();
    dispatch('increment');
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(save).toHaveBeenCalledWith(1);
  });

  it('saves a pending change on unmount, but nothing if everything is saved', () => {
    const pending = renderCounter();
    pending.dispatch('increment');
    pending.unmount();
    expect(pending.save).toHaveBeenCalledWith(1);

    const idle = renderCounter();
    idle.unmount();
    expect(idle.save).not.toHaveBeenCalled();
  });
});
