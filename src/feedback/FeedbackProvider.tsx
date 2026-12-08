import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { EFFECT_DURATION_MS, EFFECT_STAGGER_MS, effectsOf, type Effects } from './effects';
import {
  ActiveEffectsContext,
  FeedbackContext,
  FeedbackSettingsContext,
  NO_ACTIVE_EFFECTS,
  ToastsContext,
  type ActiveEffects,
  type FeedbackSettingsValue,
  type ReportFeedback,
  type ToastsValue,
} from './FeedbackContext';
import { feedbackService, type FeedbackService } from './feedbackService';
import {
  loadFeedbackSettings,
  saveFeedbackSettings,
  type FeedbackSettings,
} from './feedbackSettings';
import { LiveRegion, type Announcement } from './LiveRegion';
import { describeEvent } from './notices';
import { cueOf } from './sounds';
import type { Toast } from './Toasts';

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

interface FeedbackProviderProps {
  children: ReactNode;
  /** Plays sounds and vibrations; tests pass a stand-in. */
  service?: FeedbackService;
}

/**
 * Turns reported events into feedback: every event is announced to screen readers, the
 * ones that need explaining are shown as toasts too, the canvas plays their effects, and
 * the service plays their sound and vibration if the user turned them on.
 */
export function FeedbackProvider({ children, service = feedbackService }: FeedbackProviderProps) {
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [effects, setEffects] = useState<ActiveEffects>(NO_ACTIVE_EFFECTS);
  const nextId = useRef(0);
  const [settings, setSettingsState] = useState(loadFeedbackSettings);

  useEffect(() => {
    service.configure(settings);
  }, [service, settings]);

  const report = useCallback<ReportFeedback>(
    (event, tree) => {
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

      const cue = cueOf(tree, event);
      if (cue) {
        service.play(cue);
      }
    },
    [service],
  );

  // Saved here rather than in an effect, so only the user's own choices are written.
  // Turning sound on plays a sound straight away, at the chosen volume.
  const setSettings = useCallback(
    (next: FeedbackSettings) => {
      setSettingsState(next);
      saveFeedbackSettings(next);
      // Now rather than in the effect above, so the sound below already uses them.
      service.configure(next);
      if (next.sound && !settings.sound) {
        service.play('unlock');
      }
    },
    [service, settings.sound],
  );
  const settingsValue = useMemo<FeedbackSettingsValue>(
    () => ({ settings, setSettings, canVibrate: service.canVibrate }),
    [settings, setSettings, service],
  );

  const dismiss = useCallback((id: number) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);
  const toastsValue = useMemo<ToastsValue>(() => ({ toasts, dismiss }), [toasts, dismiss]);

  // The toasts are shown by a `ToastOutlet`, which the app places where they cover the
  // least. The live region has no looks, so it can go anywhere.
  return (
    <FeedbackContext value={report}>
      <FeedbackSettingsContext value={settingsValue}>
        <ActiveEffectsContext value={effects}>
          <ToastsContext value={toastsValue}>{children}</ToastsContext>
        </ActiveEffectsContext>
      </FeedbackSettingsContext>
      <LiveRegion announcement={announcement} />
    </FeedbackContext>
  );
}
