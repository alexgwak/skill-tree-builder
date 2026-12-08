import { useCallback, useRef, useState, type ReactNode } from 'react';
import { EFFECT_DURATION_MS, EFFECT_STAGGER_MS, effectsOf, type Effects } from './effects';
import {
  ActiveEffectsContext,
  FeedbackContext,
  NO_ACTIVE_EFFECTS,
  type ActiveEffects,
  type ReportFeedback,
} from './FeedbackContext';
import { LiveRegion, type Announcement } from './LiveRegion';
import { describeEvent } from './notices';
import { Toasts, type Toast } from './Toasts';

/** Older toasts make way once there are more than this. */
const MAX_TOASTS = 3;

/** Starts `effects`, marked with `key`, on top of the effects already playing. */
function addEffects(active: ActiveEffects, effects: Effects, key: number): ActiveEffects {
  const nodes = { ...active.nodes };
  for (const [id, node] of Object.entries(effects.nodes)) {
    nodes[id] = { ...node, key };
  }
  const edges = { ...active.edges };
  for (const [id, effect] of Object.entries(effects.edges)) {
    edges[id] = { effect, key };
  }
  return { nodes, edges };
}

/** Ends the effects marked with `key`, unless a later effect has replaced them. */
function removeEffects(active: ActiveEffects, key: number): ActiveEffects {
  const keep = <T extends { key: number }>(entries: Record<string, T>) =>
    Object.fromEntries(Object.entries(entries).filter(([, entry]) => entry.key !== key));
  return { nodes: keep(active.nodes), edges: keep(active.edges) };
}

/**
 * Turns reported events into feedback: every event is announced to screen readers, the
 * ones that need explaining are shown as toasts too, and the canvas plays their effects.
 */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [effects, setEffects] = useState<ActiveEffects>(NO_ACTIVE_EFFECTS);
  const nextId = useRef(0);

  const report = useCallback<ReportFeedback>((event, tree) => {
    const { message, tone, toast } = describeEvent(tree, event);
    nextId.current += 1;
    const id = nextId.current;
    setAnnouncement({ id, message, urgent: tone === 'error' });
    if (toast) {
      // The same message again replaces the old toast, so repeating an action doesn't
      // stack copies, and its time starts over.
      setToasts((previous) =>
        [...previous.filter((item) => item.message !== message), { id, message, tone }].slice(
          -MAX_TOASTS,
        ),
      );
    }

    const started = effectsOf(tree, event);
    const orders = Object.values(started.nodes).map((node) => node.order);
    if (orders.length > 0 || Object.keys(started.edges).length > 0) {
      setEffects((active) => addEffects(active, started, id));
      const duration = EFFECT_DURATION_MS + Math.max(0, ...orders) * EFFECT_STAGGER_MS;
      setTimeout(() => setEffects((active) => removeEffects(active, id)), duration);
    }
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  return (
    <FeedbackContext value={report}>
      <ActiveEffectsContext value={effects}>{children}</ActiveEffectsContext>
      <LiveRegion announcement={announcement} />
      <Toasts toasts={toasts} onDismiss={dismiss} />
    </FeedbackContext>
  );
}
