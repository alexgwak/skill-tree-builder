import { act, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildTree } from '../test/treeBuilders';
import { EFFECT_DURATION_MS, EFFECT_STAGGER_MS } from './effects';
import type { FeedbackEvent } from './events';
import { FeedbackProvider } from './FeedbackProvider';
import type { FeedbackService } from './feedbackService';
import { ToastOutlet } from './Toasts';
import { useActiveEffects, useFeedback } from './useFeedback';

const tree = buildTree({ skills: ['a', 'b', 'c'] });

/**
 * Reports events, and lists the skills playing an effect. A stand-in plays the sounds and
 * vibrations.
 */
function renderProvider() {
  const service: FeedbackService = { canVibrate: false, configure: vi.fn(), play: vi.fn() };
  const { result } = renderHook(() => ({ report: useFeedback(), effects: useActiveEffects() }), {
    wrapper: ({ children }) => (
      <FeedbackProvider service={service}>
        {children}
        <ToastOutlet />
      </FeedbackProvider>
    ),
  });
  return {
    send: (event: FeedbackEvent) =>
      act(() => {
        result.current.report(event, tree);
      }),
    playing: () => Object.keys(result.current.effects.nodes).join(' '),
    service,
  };
}

const toastMessages = () =>
  [...(screen.queryByRole('region', { name: 'Notifications' })?.querySelectorAll('p') ?? [])].map(
    (message) => message.textContent,
  );

afterEach(() => {
  vi.useRealTimers();
});

describe('FeedbackProvider', () => {
  it('shows the same message once, however often it is reported', () => {
    const { send } = renderProvider();
    send({ type: 'unlock/rejected', id: 'b', missing: ['a'] });
    send({ type: 'unlock/rejected', id: 'b', missing: ['a'] });
    expect(toastMessages()).toEqual(['b is locked. Unlock a first.']);
  });

  it('keeps the three newest toasts', () => {
    const { send } = renderProvider();
    send({ type: 'tree/load-failed' });
    send({ type: 'tree/repaired' });
    send({ type: 'unlock/rejected', id: 'b', missing: ['a'] });
    send({ type: 'tree/save-failed' });
    expect(toastMessages()).toEqual([
      'Parts of the saved skill tree were invalid and have been repaired.',
      'b is locked. Unlock a first.',
      'Changes couldn’t be saved: the browser’s storage is full or blocked.',
    ]);
  });

  it('plays an event’s effects until they are done, staggered along a chain', () => {
    vi.useFakeTimers();
    const { send, playing } = renderProvider();
    send({ type: 'skill/relocked', ids: ['a', 'b', 'c'] });
    expect(playing()).toBe('a b c');

    act(() => {
      vi.advanceTimersByTime(EFFECT_DURATION_MS + 2 * EFFECT_STAGGER_MS - 1);
    });
    expect(playing()).toBe('a b c');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(playing()).toBe('');
  });

  it('lets a later effect on a skill outlast an earlier one', () => {
    vi.useFakeTimers();
    const { send, playing } = renderProvider();
    send({ type: 'unlock/rejected', id: 'a', missing: [] });
    act(() => {
      vi.advanceTimersByTime(EFFECT_DURATION_MS / 2);
    });
    send({ type: 'unlock/rejected', id: 'a', missing: [] });
    act(() => {
      vi.advanceTimersByTime(EFFECT_DURATION_MS / 2);
    });
    expect(playing()).toBe('a');
  });

  it('plays each event’s cue, with the saved settings', () => {
    const { send, service } = renderProvider();
    expect(service.configure).toHaveBeenCalledWith({ sound: false, volume: 0.5, haptics: false });

    send({ type: 'skill/relocked', ids: ['a', 'b'] });
    expect(service.play).toHaveBeenCalledWith('cascade');
  });
});
